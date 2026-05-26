import net from "net";
import { Router } from "express";
import { ChildProcessWithoutNullStreams } from "child_process";
import { DeviceManager } from "adscrape/deviceManager";
import { socketManager } from "./webSocketManager";

const router = Router();
const deviceManager: DeviceManager = new DeviceManager();
let scrcpyProcess: ChildProcessWithoutNullStreams | null = null;
let tunnel: net.Socket | null = null;

/**
 * 
 * @returns {Router} A route between the backend and the frontend to establish the scrcpy tunnel
 */
export function createConnectTunnelRoute() {
    router.post("/connect-tunnel", (_, res) => {
        if (tunnel) return;
        tunnel = net.connect(1234, "localhost");
        tunnel.on("connect", () => {
            console.log(
                "Connected to ADB Tunnel on Port 1234 - Stream started!",
            );
            socketManager.send("tunnel_connection", "connected");
        });

        tunnel.on("close", () => {
            console.log("Closing tunnel");
            socketManager.send("tunnel_connection", "disconnected");
        });

        tunnel.on("data", (stream) => socketManager.sendRaw(stream));
        return res.json({ result: "ONLINE" });
    });
    return router;
}

/**
 * 
 * @returns {Router} A route between the backend and the frontend to demolish the scrcpy tunnel
 */
export function createDisconnectTunnelRoute() {
    router.post("/disconnect-tunnel", (_, res) => {
        if (tunnel) {

            tunnel.destroy();
            tunnel = null;
        }

        socketManager.send("tunnel_connection", "disconnected");

        return res.json({ result: "OFFLINE" });
    });
    return router;
}

/**
 * 
 * @returns {Router} A route between the backend and the frontend to enable heartbeat of the backend
 */
export function createStatusRoute() {
    router.get("/status-heartbeat", (_, res) => {
        res.json({
            scrcpyProcess: scrcpyProcess ? "ONLINE" : "OFFLINE",
            devices: deviceManager.checkDevices(),
            netSocketTunnel: tunnel ? "ONLINE" : "OFFLINE",
        });
    });
    return router;
}

/**
 * 
 * @returns {Router} A route between the backend and the frontend to start the srccpy server on the device
 */
export function createScrcypeRoute() {
    router.post("/start-scrcpy", (_, res) => {
        if (!scrcpyProcess) {
            try {
                scrcpyProcess = deviceManager.initScrcpyServer();

                scrcpyProcess.on("exit", () => {
                    console.log("Scrcpy server exiting.");
                    deviceManager.removeForward();
                    scrcpyProcess = null;
                });
            } catch (e) {
                console.error(e);
                return res.json({ result: "OFFLINE" });
            }
        }
        return res.json({ result: "ONLINE" });
    });
    return router;
}
