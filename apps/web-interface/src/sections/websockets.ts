import { fetchData, taskFinished } from "./processing/main";
import { displayError, handleLogChunk, consolePrint } from "./console";
import { updateBackendStatus } from "./scan/main";
import { feedMuxer} from "./scan/mirroring";

type statusT = {
    scrcpyServerEnabled: boolean,
    tunnelConnected: boolean,
    websocketConnected: boolean,
    devices: string[]
};

export const status: statusT = {
    scrcpyServerEnabled: false,
    tunnelConnected: false,
    websocketConnected: false,
    devices: [],
}

type MsgType = 'stream' | 'tunnel_connection' | 'log' | 'ERROR' | 'db_update' | 'task_info';

let sock: WebSocket | null = null;

function connectWebSocketGreedy() {
    console.log("Connecting to sock");

    if(sock) {
        sock.onclose = null;
        sock.close();
    }

    sock = new WebSocket('ws://localhost:4321');
    
    const hangingTimeout = setTimeout(() => {
        if (sock?.readyState != WebSocket.OPEN) {
            console.log("Retrying socket connection");
            connectWebSocketGreedy();
        }

    }, 500);

    sock.binaryType = 'arraybuffer';

    sock.onerror = (error) => {
        console.error("WebSocket failed to connect:", error);
        sock?.close();
    };

    sock.onclose = () => {
        clearTimeout(hangingTimeout);
        console.log("Lost websocket, retrying");
        sock = null;
        status.websocketConnected = false;
        updateBackendStatus();
        setTimeout(connectWebSocketGreedy,2000);
    }
    
    sock.onopen = () => {
        clearTimeout(hangingTimeout);
        console.log("Frontend connected to the websocket!");
        status.websocketConnected = true;
        updateBackendStatus();
    };
    
    sock.onmessage = (msgEvent) => {
        let msg: {data: any | ArrayBuffer, type: MsgType} = {data: null, type: 'stream'};
        if (typeof msgEvent.data === 'string'){
            try{
                msg = JSON.parse(msgEvent.data) as {data: any, type: MsgType};
            } catch {
                console.error(`Failed to parse ${msgEvent.data} as json`);
                return;
            }
        } else {
            msg.data = msgEvent.data as ArrayBuffer;
            msg.type = 'stream';
        }
        msgHandlers[msg.type]?.(msg.data);
    };
}

connectWebSocketGreedy();

const msgHandlers: Record<MsgType, (msg:any) => void> = {
    stream: (msg) => {
        feedMuxer(msg);
    },
    tunnel_connection: (msg) => {
        if(msg === 'connected') status.tunnelConnected = true;
        if(msg === 'disconnected') status.tunnelConnected = false; 
    },
    log: (msg) => {
        handleLogChunk(msg);    
    }, 
    ERROR: (msg) => {
        displayError(msg);
    },
    db_update: () => {
        fetchData();
        consolePrint('FE: Database fetched');
    },
    task_info: (msg) => {
        taskFinished(msg);
        
    }
}



