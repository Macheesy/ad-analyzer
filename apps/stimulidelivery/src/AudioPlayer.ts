/**
 * Custom AudioPlayer wrapper to control the external speaker
 * Uses MPlayer, Source: https://www.mplayerhq.hu/
 */

import { spawn, ChildProcessWithoutNullStreams } from "node:child_process";
import fs from 'fs';

export class AudioPlayer {
    private audio: ChildProcessWithoutNullStreams | null = null;
    private paused: boolean = false;


    public init(filename: string, onEnd: () => void) {
        if (!fs.existsSync(filename)){
            throw new Error(`The "${filename}" does not exist`);
        }
        
        this.audio = spawn("mplayer", ["-slave", filename]);

        this.audio.stdout.on("data", (data: Buffer) => {
            process.stdout.write(data.toString());
        });

        this.audio.stderr.on("data", (data: Buffer) => {
            console.error("mplayer err:", data.toString());
        });

        this.audio.on("close", () => {
            onEnd();
            this.audio = null;
        });

        this.paused = false;

        this.pause();
    }

    public pause() {
        if (!this.audio || this.paused) return;
        this.audio.stdin.write("pause\n");
        this.paused = true;
    }

    public resume() {
        if (!this.audio || !this.paused) return;
        this.audio.stdin.write("pause\n");
        this.paused = false;
    }

    public stop() {
        if (!this.audio) return;
        this.audio.stdin.write("quit\n");
        this.audio.kill();
        this.audio = null;
    }

    public seek(seconds: number) {
        if (!this.audio) return;
        this.audio.stdin.write(`seek ${seconds} 0\n`);
    }

}