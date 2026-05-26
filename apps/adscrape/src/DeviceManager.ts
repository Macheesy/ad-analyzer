/**
 * Author: Matěj Pěta
 * Brief: Device manager class, managing the connection of adb and cdp.
 */

import { execSync, spawn, ChildProcessWithoutNullStreams } from "child_process";
import { getPaths } from "@bakalarka/utils";
import path from 'path';


export class DeviceManager {

    public device: string | null = null;

    public getDevice(): string {
        if (!this.device) {
            throw new Error("Could not find a device to return");
        }
        return this.device;
    }

    // Returns an array of connected device IDs
    public checkDevices(): string[] {
        try {
            const result = execSync("adb devices", { encoding: "utf-8" });

            const lines = result.split("\n").filter(line => line.trim() !== "");

            // remove the header line
            lines.shift();

            // extract only device IDs, which are after the first tab
            const devices: string[] = lines.map(line => line.split("\t")[0]).filter((id): id is string => typeof id == 'string' && id !== "");

            return devices;

        } catch (error) {
            throw new Error("Couldn't check connected adb devices", { cause: error });
        }
    }

    // Initiliazises ADB connection by running adb devices command, throws an error if no devices are connected.
    private initADB() {
        try {
            const devices = this.checkDevices();
            if (devices.length <= 0) {
                throw new Error("No devices connected.");
            }
            console.log("Device(s) detected:", devices);
            if (devices.length > 1) {
                throw new Error("More than 1 device detected. Please remove any additional devices");
            }
            this.device = devices[0] ?? 'Unknown-Device-Id';
        }
        catch (error) {
            throw new Error("Failed to initialize ADB", { cause: error });
        }
    }

    // Forward Chrome DevTools port
    private initCDP() {
        try {
            execSync("adb forward tcp:9222 localabstract:chrome_devtools_remote", { encoding: "utf-8" });
            console.log("CDP port forwarded.");
        } catch (error) {
            throw new Error("Failed to forward CDP ", { cause: error });
        }
    }

    /**
     * Attempts to initialize Android debug bridge and Chrome devtools protocol 
     */
    public init() {
        try {
            this.initADB();
            this.initCDP();
            console.log("Device connected successfully.\n");
        } catch (error) {
            throw new Error("Failed to initialize device manager", { cause: error });
        }
    }

    /**
     * Function that removes adb's port forwarding 
     */
    public close(): void {
        try {
            console.log("Removing ADB port forward");
            execSync("adb forward --remove tcp:9222", { encoding: "utf-8" });
        } catch (e) {
            throw new Error("Failed to close device manager", { cause: e });
        }
    }

    // scrcpy server binary (see: https://github.com/Genymobile/scrcpy)
    private forwardScrcpyTcpPort() {
        execSync(`adb push ${path.join(getPaths().ADSCRAPE, 'scrcpy-server')} /data/local/tmp/scrcpy-server-manual.jar`, { encoding: "utf-8" });
    }

    private pushScrcpyServer() {
        execSync("adb forward tcp:1234 localabstract:scrcpy");
    }

    private startScrcpyServer(): ChildProcessWithoutNullStreams {
        return spawn('adb', [
            'shell',
            'CLASSPATH=/data/local/tmp/scrcpy-server-manual.jar',
            'app_process',
            '/',
            'com.genymobile.scrcpy.Server',
            '3.3.4',
            'tunnel_forward=true',
            'audio=false',
            'control=false',
            'cleanup=false',
            'raw_stream=true'
        ]);
    }

    public initScrcpyServer(): ChildProcessWithoutNullStreams {
        try{

            this.initADB();
            this.forwardScrcpyTcpPort();
            this.pushScrcpyServer();
            return this.startScrcpyServer();
        }   catch(e){
            throw new Error(`Could not start the scrcpy server`, {cause: e});
        }
    }

    public removeForward(): void {
        execSync("adb forward --remove tcp:1234");
    }

}



