import { type AdvertisementMetaGroup, type LandingPageDataGroup, type ScanTableData, type ClassifiedAd } from "@bakalarka/types";
import { getAdscrape, getClassification, getContentscrape, getScans, runClassification, runContentScrape } from "../../APIs";
import { drawCharts, updateSelectDevices } from "../graph/main";
import { consolePrint } from "../console";
import { createGridControls, drawGrid, setGridScanId } from "./scanDetail";

export interface AllData {
    adscrape: AdvertisementMetaGroup[], 
    contentscrape: LandingPageDataGroup[], 
    classify: ClassifiedAd[],
}

interface AllDataCounts {
    adscrapeCount: number, 
    contentscrapeCount: number, 
    classifyCount: number
}

type IndexedDataCounters = Record<number, AllDataCounts>;
type IndexedData = Record<number, AllData>;

/**
 * uh
 */
interface currentDB {
    scans: ScanTableData[],
    data: IndexedData,
    dataCounts: IndexedDataCounters,
}

type AppType = 'discovery' | 'contentscrape' | 'classification';

export type task = {
        appRunning: boolean
        scanId:number,
        appType: AppType,
        args: any,
        taskFn: (scanId: number, args: any) => Promise<Response>,
}

export const taskQ: task[] = [];
export let dbState: currentDB | null = null;

export async function fetchData() {
    const scans = (await (await getScans()).json()) as ScanTableData[];
    const allData: IndexedData = await pullAll(scans);
    const allDataCounts: IndexedDataCounters = countAll(allData);
    dbState = {scans, data:allData, dataCounts: allDataCounts};
    
    updateSelectDevices(scans);
    drawTableContent(scans,allDataCounts);
    drawCharts({device: 'all', dateFrom: '2020-01-01',dateTo: '2030-01-01'},{device: 'all', dateFrom: '2020-01-01',dateTo: '2030-01-01'});
    drawGrid();
}

function drawTableContent(scans: ScanTableData[], allDataCounts: IndexedDataCounters) {
    const scansTable = document.getElementById("scansTable");
    scansTable!.innerHTML= "";
    scans.forEach(row => {
        
        const tr = document.createElement('tr');

        const newCell = (content: string, options?: {color: string}) => {
            const td = document.createElement('td');
            td.textContent = content;
            if(options){
                td.style.color = options.color;
            }
            tr.appendChild(td);
        };
        
        const newClickCell = (content: string, fn: () => void) => {
            const td = document.createElement('td');
            td.textContent = content;
            td.classList.add('buttonCell')
            td.addEventListener('click', fn)
            tr.appendChild(td);
        };

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = 'id';
        checkbox.className = 'tableCheckBox';
        checkbox.value = row.id.toString();
        checkbox.addEventListener('change', () => {
            changeButtonValidity();
        })
        const checkBoxTd = document.createElement('td');
        checkBoxTd.appendChild(checkbox);
        tr.appendChild(checkBoxTd);
        newCell(row.id.toString());
        newCell(row.device);
        newCell(row.scan_time);
        newCell(row.scan_date);
        const counts = allDataCounts?.[row.id];

        if (counts) {
            newCell(counts.adscrapeCount.toString());

            if (counts.adscrapeCount === counts.contentscrapeCount) {
                newCell(counts.contentscrapeCount.toString(), { color: 'green' });
            } else if (counts.contentscrapeCount === 0) {
                newCell(counts.contentscrapeCount.toString(), { color: 'grey' });
            } else {
                newCell(counts.contentscrapeCount.toString(), { color: 'yellow' });
            }

            if (
                counts.classifyCount === counts.contentscrapeCount
            ) {
                newCell(counts.classifyCount.toString(), { color: 'green' });
            } else {
                newCell(counts.classifyCount.toString(), { color: 'grey' });
            }
        }

        newClickCell('Expand', () => setGridScanId(row.id));
        
        scansTable?.appendChild(tr);
        changeButtonValidity();
    });
}


async function pullAll(scans: ScanTableData[]) {
    const allIds: number[] = [];
    scans.forEach(scan => allIds.push(scan.id))

    const allData = await Promise.all(
        scans.map(async (scan) => { 
            return [scan.id, {
                adscrape: await (await getAdscrape(scan.id)).json(),
                contentscrape: await (await getContentscrape(scan.id)).json(),
                classify: await (await getClassification(scan.id)).json()
            }]
        })
    );

    return Object.fromEntries(allData);
}

function countAll( data: IndexedData ){
    const allDataCounts: IndexedDataCounters = {};

        Object.entries(data).forEach(([scanId,scanData]) => {

        let adscrapeCount = 0;
        scanData.adscrape.forEach(group => {
            adscrapeCount+= group.advertisements.length;
        });

        let contentscrapeCount = 0;
        scanData.contentscrape.forEach(group => {
            contentscrapeCount+= group.pageData.length;
        })

        const classifyCount = scanData.classify.length;

        allDataCounts[Number(scanId)] = {
            classifyCount,
            adscrapeCount,
            contentscrapeCount 
        }
    })

    return allDataCounts;

}

fetchData();
createGridControls();

const form = document.getElementById('processForm') as HTMLFormElement;

form.addEventListener('submit', (e) => {
    e.preventDefault();
    const formData = new FormData(form);
    const checkedScanIds = formData.getAll('id').map(val => Number(val));
    

    if (checkedScanIds.length === 0) {
        return;
    }

    switch (e.submitter?.getAttribute('MassAction')) {
        case 'scrape':
            console.log(`Scrape ${checkedScanIds}`)
            massScrape(checkedScanIds,Number(formData.get('contentscrapeTimeout')), (formData.get('contentscrapeVerbose') !== null), 
            Number(formData.get('contentscrapeWorkerCount')));
            break;
            case 'classify':
            console.log(`Classify ${checkedScanIds}`)
            massClassify(checkedScanIds,formData.get('classifiers')!.toString(), (formData.get('classifyVerbose') !== null));
            break;
    
        default:
            break;
    }
})

function massScrape(scanIds: number[], timeout: number, verbose: boolean, workerCount: number) {
    const args = {
        timeout, 
        verbose,
        workerCount
    }
    scanIds.forEach(id => {
        queueTask(id,'contentscrape',runContentScrape, args);
    })
    queueStart();
}

function massClassify(scanIds: number[], classifier: string, verbose:boolean) {
    const args = {
        classifier,
        verbose
    }
    scanIds.forEach(id => {
        queueTask(id,'classification',runClassification,args);
    })
    queueStart();
}

export async function queueStart() {
    if(!taskQ || taskQ.length == 0 || !taskQ[0]) return;
    if(taskQ[0].appRunning) return;

    taskQ[0].appRunning = true;
    consolePrint(`FE: Executing task ${taskQ[0].appType} of scan with ID ${taskQ[0].scanId}...`);
    try {
        const res = await (await taskQ[0].taskFn(taskQ[0].scanId,taskQ[0].args)).json();
        console.log(`Response for task of scan ${res.scanId} accepted`);
    } catch {
        console.error(`Couldn't start task`);
        taskQ.shift();
    }
}

export function taskFinished(msg: {result: string, scanId: number}) {
    if(!taskQ || taskQ.length == 0 || !taskQ[0]) return;
    consolePrint(`FE: Task for ${taskQ[0].appType} with ID ${msg.scanId} resulted in ${msg.result}`);
    if(taskQ[0].scanId == msg.scanId) {
        taskQ.shift();
        queueStart();
    } else {
        console.error('Task 0 not found to move task queue');
    }
    drawQueue();
}

function queueTask(scanId: number, appType: AppType, taskFn: (num: number, args: any) => Promise<Response>, args: any) {
    taskQ.push({
        appRunning: false,
        scanId,
        appType,
        taskFn,
        args
    })
    consolePrint(`FE: Task for ${appType} with ID ${scanId} added to task queue.`);
    drawQueue();
}

function drawQueue() {
    let htmlString: string = '>';
    const queueDiv = document.getElementById('taskQueue');
    taskQ.forEach(task => {
        htmlString += `${task.appType == 'classification' ? 'C' : 'S'}${task.scanId}|`
    }) 
    queueDiv!.innerText = htmlString;
}

const allCheckBox = document.getElementById('ids') as HTMLInputElement;
allCheckBox.checked = false;

allCheckBox!.addEventListener('click', () => {
    if(allCheckBox.checked) {
        changeAllBoxes(true);
    } else {
        changeAllBoxes(false);
    }
})

function changeAllBoxes(checked: boolean) {
   const boxes = Array.from(document.getElementsByName('id')) as HTMLInputElement[];
   boxes!.forEach(box => {
    box.checked = checked;
   })
   changeButtonValidity();
}

function changeButtonValidity() {
    const boxes = Array.from(document.getElementsByName('id')) as HTMLInputElement[];
    const checkedBoxes = boxes.filter(box => box.checked == true)
    if(checkedBoxes.length <= 0){
        (document.getElementById('massScrapeButton') as HTMLInputElement)!.disabled = true;
        (document.getElementById('massClassifyButton') as HTMLInputElement)!.disabled = true;
    } else {
        (document.getElementById('massScrapeButton') as HTMLInputElement)!.disabled = false;
        
        let classifyDisabled:boolean = false;
        
        checkedBoxes.forEach(box => {
            const datacount = dbState?.dataCounts[Number(box.value)];
            if(datacount){
                console.log(datacount.contentscrapeCount);
                console.log(datacount.adscrapeCount);
                if(datacount.contentscrapeCount == 0){
                    classifyDisabled = true;
                }
            }
        });
        
        (document.getElementById('massClassifyButton') as HTMLInputElement)!.disabled = classifyDisabled;
    }

}

