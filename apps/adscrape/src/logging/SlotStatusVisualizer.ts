/**
 * Author: Matěj Pěta
 * Brief: A utility class for more concise logging during the application execution while searching for advertisements during DOM parsing
 */


import logUpdate from "log-update";
import { DOM_DISCOVERY_EVALUATE_TIMEOUT_ALL } from "../libs/configurableParameters";

export class SlotStatusVisualizer {
    slotsTotal: number = 0;
    loadingTo: number = 0;
    slotStatuses: string[] = [];

    constructor(numOfSlots: number) {
        this.slotsTotal = numOfSlots;
        this.slotStatuses = Array<string>(numOfSlots).fill("Pending..");
    }

    private visual() {
        let text = "";
        for (let slot = 0; slot < this.slotsTotal; slot++) {
            text += `\n Ad slot ${slot}: ${this.slotStatuses[slot]}`;
        }
        return text;
    }

    public displayStatus() {
        if (this.loadingTo < 0) {
            logUpdate(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Status: Scrolling finished, initiating a ${DOM_DISCOVERY_EVALUATE_TIMEOUT_ALL/1000}s timeout...
${this.visual()}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
        } else {
            logUpdate(`
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Status: Scrolling to Ad Slot #${this.loadingTo} of ${this.slotsTotal - 1}
${this.visual()}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
`);
        }
    }

    public updateSlot(slotID: number, status: string) {
        this.slotStatuses[slotID] = status;
        this.displayStatus();
    }

    public updateLoad(id: number) {
        this.loadingTo = id;
        this.displayStatus();
    }

    public timeOutCheckers() {
        for (let i = 0; i < this.slotStatuses.length; i++) {
            if (this.slotStatuses[i] === "Checking Visibility...") {
                this.slotStatuses[i] = "Timed out";
            }
        }
        this.displayStatus();
    }
}
