/**
 * Singleton used to control verbosity of modules
 */
import logUpdate from "log-update";

let verbose = false;

export function setVerbose(verb: boolean) {
    verbose = verb;
}

export const logUpdateWrapped = Object.assign(
    (msg: string) => {
        if (!verbose) return;
        logUpdate(msg);
    },
    {
        done: () => {
            if (!verbose) return;
            logUpdate.done();
        }
    }
)