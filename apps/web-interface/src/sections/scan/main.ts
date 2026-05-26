import { runAdscrape, statusHeartbeat } from "../../APIs";
import { clearConsole } from "../console";
import { status } from "../websockets";
import { connectTunnelButton, disconnectTunnelButton, scrcpyServerButton } from "./mirroring";

const scanButton = document.getElementById('scanButton');
scanButton?.addEventListener('click', async () => {
    clearConsole();
    runAdscrape();
});



const GOODCOLOR: string = 'rgba(13, 68, 22, 0.61)';
const BADCOLOR: string = 'rgba(105, 30, 30, 0.61)';
const NEUTRALCOLOR: string = 'rgba(68, 68, 68, 0.61)';


setInterval( async () => {
        if(status.websocketConnected){
            const statusJson = await statusHeartbeat();
            status.devices = statusJson.devices;
            status.scrcpyServerEnabled = statusJson.scrcpyProcess == 'ONLINE';
            status.tunnelConnected = statusJson.netSocketTunnel == 'ONLINE';
            
        } else {
            status.devices = [];
            status.scrcpyServerEnabled = false;
            status.tunnelConnected = false;
        }
        updateDeviceStatus();
        updateScrcpyStatus();
        updateTunnelStatus();
},2000);

function updateDeviceStatus(){
    const scanButton = document.getElementById('scanButton') as HTMLInputElement;
    if(!scanButton) {
        return;
    }

    scanButton.disabled = true;
    scrcpyServerButton.disabled = true;

    const deviceStatus = document.getElementById('devicesStatusCheck');
    if(!deviceStatus){
        return;
    }
    const numOfDevices = status.devices.length;
    if (numOfDevices == 1) {
        deviceStatus.innerText = `Devices connected: ${status.devices}`;
        scanButton.disabled = false;
        scrcpyServerButton.disabled = false;
        deviceStatus.style.backgroundColor = GOODCOLOR;
    }
    else if(numOfDevices <= 0){
        deviceStatus.innerText = "No devices connected";
        deviceStatus.style.backgroundColor = NEUTRALCOLOR;
    } else if (numOfDevices > 1) {
        deviceStatus.innerText = `Devices connected: ${status.devices}`;
        deviceStatus.style.backgroundColor = BADCOLOR;
    }
}

function updateScrcpyStatus() {
    const scrcpyStatus = document.getElementById('scrcpyStatusCheck');
    if(!scrcpyStatus){
        return;
    }
    if(status.scrcpyServerEnabled){
        scrcpyStatus.innerText = `Mirroring server enabled`;
        scrcpyStatus.style.backgroundColor = GOODCOLOR;
        disconnectTunnelButton.disabled = false;
        connectTunnelButton.disabled = false;
    } else {
        scrcpyStatus.innerText = `Mirroring server disabled`;
        scrcpyStatus.style.backgroundColor = NEUTRALCOLOR;
        disconnectTunnelButton.disabled = true;
        connectTunnelButton.disabled = true;
    }
}

function updateTunnelStatus() {
    const tunnelStatus = document.getElementById('tunnelStatusCheck');
    if(!tunnelStatus){
        return;
    }
    if(status.tunnelConnected){
        tunnelStatus.innerText = `Tunnel enabled`;
        tunnelStatus.style.backgroundColor = GOODCOLOR;
    } else {
        tunnelStatus.innerText = `Tunnel disabled`;
        tunnelStatus.style.backgroundColor = NEUTRALCOLOR;
    }
}

export function updateBackendStatus(): void {
    const backendStatus = document.getElementById('websocketStatusCheck');
    if(!backendStatus){
        return;
    }

    if(status.websocketConnected){
        backendStatus.innerText = `Backend server connected`;
        backendStatus.style.backgroundColor = GOODCOLOR;
    } else {
        backendStatus.innerText = `Backend server disconnected`;
        backendStatus.style.backgroundColor = BADCOLOR;
    }
}
