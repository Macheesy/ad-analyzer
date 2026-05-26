
export function displayError(msg: string){
    lines.push(msg);
    curLine++;
    updateConsole();
}

let lines: string[] = [];
let curLine: number =  0;

export function clearConsole() {
    lines = [];
    curLine = 0;
    const logDivScan = document.getElementById('logOutputScan');
    logDivScan!.scrollTop = logDivScan!.scrollHeight;
}

/**
 * A helper to parse ANSI characters from the updateLog function to make sure, it looks nice in the browser as well as the console
 * This is pretty inneficient for larger command logs though
 * @param chunk 
 * @returns 
 */
export function handleLogChunk(chunk: string) {
    // eslint-disable-next-line no-control-regex
    const parts = chunk.match(/\x1b\[[0-9;?]*[A-Za-z]|[^\x1b]+/g); // All the ansi codes start with escape (\x1b) followed by '[' and the code ex: \x1b[2K (delete line)
    if(!parts) return; 

        const textParts = [];
        for(const part of parts){
            if(part.startsWith('\x1b')){
                const command = part.slice(-1);
                const commandValue = Number(part.match(/\d+/)?.[0] || '1')
                switch(command) {
                    case 'A': //Move up
                        curLine -= Math.max(0,commandValue);
                        break;
                    case 'B': // Move down
                        curLine  += commandValue;
                        expandLines(curLine);
                        break;
                    case 'K': // Clears line
                        if(commandValue == 2){
                            lines[curLine] = '';
                        }
                        break;
                    default: //Ignore the rest
                        break;
                }
            } else {
                textParts.push(part);
                const partSplitByN = part.split('\n');
        partSplitByN.forEach((part,index) => {
            if(part != '') {
                expandLines(curLine);
                if(textParts.length > 1){
                    lines[curLine] += part;
                } else {
                    lines[curLine] = part;
                }
            }
            if(index < partSplitByN.length -1){ // This handles \n that are in the middle of the parts
                curLine++;
                expandLines(curLine);
            }
        });
            }
        }
        //const textString = textParts.join(' ');
        
    

    updateConsole();
    return;
}

/**
 * Prevents jumping to undefined
 * @param curLine 
 */
function expandLines(curLine: number){
    while (lines.length <= curLine){
        lines.push('');
    }
}

function updateConsole() {
    const logDivScan = document.getElementById('logOutputScan');
    const logDivProcess = document.getElementById('logOutputProcess');
    if (!logDivScan || !logDivProcess) return;

    logDivScan.innerText = lines.join('\n');
    logDivScan.scrollTop = logDivScan.scrollHeight;

    logDivProcess.innerText = lines.join('\n');
    logDivProcess.scrollTop = logDivProcess.scrollHeight;
}

export function consolePrint(msg:string) {
    lines[curLine] = msg;
    curLine++;
    expandLines(curLine);
    updateConsole();
}