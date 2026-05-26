import { WebSocketServer, WebSocket } from 'ws'

class SocketManager {
     private wss: WebSocketServer | null = null;
     public currentClient: WebSocket | null = null;

     public init(port:number){
        this.wss = new WebSocketServer({ port });
        console.log('WebSocketServer started');
        
        this.wss.on('connection', (ws) => {
            console.log('Client detected on the websocket');
            this.currentClient = ws;
        
            ws.on('close', () => {
                if (this.currentClient == ws) this.currentClient = null;
            })
        });
    }

    //Assuming data is a json object or a string
    send(type: string, data: unknown) {
        if (this.currentClient && this.currentClient.readyState == 1) {
            this.currentClient.send(JSON.stringify({type, data}));
        }
    }

    sendRaw(stream: Buffer | ArrayBuffer | string) {
        if (this.currentClient && this.currentClient.readyState == 1) {
            this.currentClient.send(stream);
        }
    }
}

export const socketManager = new SocketManager();