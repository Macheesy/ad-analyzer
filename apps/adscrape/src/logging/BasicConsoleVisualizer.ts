/**
 * Author: Matěj Pěta
 * Brief: A class used to keep track of the current scroll progress, implemented as a class due to the necessity to keep
 * track of, whether it was registered for that page context.
 */

import logUpdate from "log-update";

export class BasicConsoleVisualizer {
    registeredOnPage: boolean = false;

    public updateScroll(this:void, curr: number, max: number) {
        let numOfBlocks: number;
        let percentComplete: string;
        const barLength = 25;
        if (curr < max) {
            numOfBlocks = (curr / max) * 25;
            percentComplete = ((curr / max) * 100).toPrecision(2);
            const blockString: string =
                "█".repeat(numOfBlocks) + " ".repeat(barLength - numOfBlocks);
            logUpdate(`Scrolling in progress...
━━━━━━━━━━━━━━━━━━━━━━━━━
${blockString} ${percentComplete}%
━━━━━━━━━━━━━━━━━━━━━━━━━`);
        }
    }
}
