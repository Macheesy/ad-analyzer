import { connectTunnel, startScrcpyServer, disconnectTunnel} from "../../APIs";
import { status } from "../websockets";
import JMuxer from 'jmuxer';



export const scrcpyServerButton = document.getElementById('startScrcpyServerButton') as HTMLInputElement;
scrcpyServerButton?.addEventListener('click', async () => {
    status.scrcpyServerEnabled = await startScrcpyServer();
});

export const connectTunnelButton = document.getElementById('connectNetTunnelButton') as HTMLInputElement;
connectTunnelButton?.addEventListener('click', async () => {
    sendTunnelConnect();
});

export const disconnectTunnelButton = document.getElementById('disconnectNetTunnelButton') as HTMLInputElement;
disconnectTunnelButton?.addEventListener('click', async () => {
    sendTunnelDisconnect();
});

function sendTunnelDisconnect() {
    if(!status.websocketConnected){
        console.error("websocket not open, can't connect to tunnel");
        return;
    }
    disconnectTunnel();
}

export function sendTunnelConnect() {
    if(!status.websocketConnected){
        console.error("websocket not open, can't connect to tunnel");
        return;
    }
    connectTunnel();
}

const jmuxer = new JMuxer({
    node: 'player',
    mode: 'video',
    flushingTime: 0,
    fps: 60,
});


export function feedMuxer(msg: ArrayBuffer) {
    jmuxer.feed({
        video: new Uint8Array(msg)
    });
}


