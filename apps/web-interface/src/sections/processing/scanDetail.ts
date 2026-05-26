import { categories, type AdvertisementMetaGroup, type LandingPageDataGroup, type ClassifiedAd } from "@bakalarka/types";
import { dbState } from "./main";
import type { AllData } from "./main";

type Stage = "Discovered" | "Scraped" | "Classified";

const stages: Stage[] = [ "Discovered" , "Scraped" , "Classified"];


type GridOptions = {
    scanId: number;
    stage: Stage;
    websites: string[];
    categories: string[];
};

const websites = [
    'cnn.com', 'https://www.msn.com/', 'https://www.novinky.cz/'
]

const currentGridOptions: GridOptions = {
    scanId: 1,
    stage: "Discovered",
    websites: [...websites],
    categories: [...categories],
}

function toggleCategory(category:string, reference: HTMLButtonElement) {
    if(!currentGridOptions) return;
    reference.classList.toggle('activeSelect');
    if(currentGridOptions.categories.includes(category)){
        currentGridOptions.categories.splice(currentGridOptions.categories.indexOf(category),1);
    } else {
        currentGridOptions.categories.push(category);
    }
    drawGrid();
}

function toggleWebsite(website:string, reference: HTMLButtonElement) {
    if(!currentGridOptions) return;
    reference.classList.toggle('activeSelect');
    if(currentGridOptions.websites.includes(website)){
        currentGridOptions.websites.splice(currentGridOptions.websites.indexOf(website),1);
    } else {
        currentGridOptions.websites.push(website);
    }
    drawGrid();
}

function swapStage(stage: Stage, reference: HTMLButtonElement) {
    if(!currentGridOptions) return;
    document.querySelectorAll('.stageSelect').forEach(el => el.classList.remove('activeSelect'));
    reference.classList.add('activeSelect');
    currentGridOptions.stage = stage;
    drawGrid();
}

/**
 * A front-end visual change, to shorten full website names
 * @param content string identifying this select
 * @returns The fixed content string
 */
function websiteFixUp(content: string): string {
    if(content.includes('https://www.msn.com/')){
        return "MSN";
    }
    else if(content.includes('https://www.novinky.cz/')){
        return "Novinky";
    }
    else if(content.includes('cnn.com')){
        return "CNN";
    }
    return content;
}

const newToggleButton = <T>(content: T, fn: (content: T, reference: HTMLButtonElement) => void,): HTMLButtonElement => {
            const button = document.createElement('button');
            button.classList.add('scanAdsSelect')
            const contentString = content as string;
            button.value = contentString;
            button.innerText = websiteFixUp(contentString);
            button.addEventListener('click', () => fn(content, button));
            return button;
}

export function setGridScanId(scanId: number){
    if(!currentGridOptions) return;
    currentGridOptions.scanId = scanId;
    drawGrid();
}

export function createGridControls(){
    createStageSelect();
    createWebsiteSelect();
    createCategoriesSelect();
}

function createCategoriesSelect(){
    const parentDiv = document.getElementById('categoriesSelect');
    if(!parentDiv) return;
    categories.forEach(cat => {
        const btn = newToggleButton(cat, (cat,button) => toggleCategory(cat,button));
        btn.classList.add('categorySelect');
        btn.classList.add('activeSelect');
        parentDiv.appendChild(btn);
    })
}



function createWebsiteSelect(){
    const parentDiv = document.getElementById('websiteSelect');
    if(!parentDiv) return;
    websites.forEach(website => {
        const btn = newToggleButton(website, (website, button) => toggleWebsite(website, button))
        btn.classList.add('websiteSelect');
        btn.classList.add('activeSelect');
        parentDiv.appendChild(btn);
    })
}

function createStageSelect(){
    const parentDiv = document.getElementById('stagesSelect');
    if(!parentDiv) return;
    stages.forEach(stage => {
        const btn = newToggleButton(stage, (stage,button) => swapStage(stage,button))
        btn.classList.add('stageSelect');
        if(stage == "Discovered") {btn.classList.add('activeSelect')};
        parentDiv.appendChild(btn);
    })
}


export function drawGrid() {
    const filteredScanData = filterGridData(currentGridOptions);
    if (!filteredScanData) {
        return;
    }

    let gridCards: HTMLDivElement[];
    switch (currentGridOptions.stage) {
        case "Discovered":
            gridCards = getAdscrapeCards(filteredScanData.adscrape);
            break;
        case "Classified":
            gridCards = getClassificationCards(filteredScanData.classify);
            break;
        case "Scraped":
            gridCards = getContentscrapeCards(filteredScanData.contentscrape);
            break;
    }

    const gridDiv = document.getElementById('adGridDiv');
    if(!gridDiv) {
        return;
    }
    gridDiv.innerHTML = '';
    gridCards.forEach(card => {
        gridDiv.appendChild(card);
    })
}

function getAdscrapeCards(metaGroups: AdvertisementMetaGroup[]){
    const cards: HTMLDivElement[] = [];

    metaGroups.forEach(group => {
        group.advertisements.forEach(ad => {
            const div = document.createElement('div');
            div.classList.add('card');
            const adUrlAnchor = document.createElement('a');
            adUrlAnchor.innerText = `Link: ${cleanUpUrl(ad.adUrl) ?? ''}`;
            adUrlAnchor.href = ad.adUrl ?? "";
            div.appendChild(adUrlAnchor);
            
            if(ad.description){
                const descP = document.createElement('p');
                descP.innerText = `Description: ${ad.description}`;
                div.appendChild(descP);
            }

            cards.push(div);
        })
    })
    return cards;
}

function getClassificationCards(wrappers: ClassifiedAd[]){
    const cards: HTMLDivElement[] = [];

    wrappers.forEach(ad => {
        const div = document.createElement('div');
        div.classList.add('card');

        const linkAnchor = document.createElement('a');
        linkAnchor.innerText = `Link: ${cleanUpUrl(ad.ad?.link ?? '') ?? ''}`;
        linkAnchor.href = ad.ad?.link ?? "";
        const categoryP = document.createElement('p');
        categoryP.innerText = `Category: ${ad.category ?? ''}`;

        const scoreP = document.createElement('p');
        scoreP.innerText = `Confidence Score: ${ad.score ?? ""}`;

        
        div.appendChild(linkAnchor);
        div.appendChild(categoryP);
        div.appendChild(scoreP);
        cards.push(div);
    })
    return cards;
}

function cleanUpUrl(url:string | null): string {
    try {
        if(!url){
            throw new Error("Url was null");
        }

        const normalized = url.startsWith("http") ? url : `https://${url}`;
        const parsedUrl = new URL(normalized);
        return parsedUrl.host + parsedUrl.pathname;
    }
    catch (e) {
        throw new Error(`Couldn't parse: "${url}" as an URL`, {cause:e});
    }
}

function getContentscrapeCards(lpds: LandingPageDataGroup[]){
    const cards: HTMLDivElement[] = [];

    lpds.forEach(group => {
        group.pageData.forEach(ad => {
            const div = document.createElement('div');
            div.classList.add('card');
            
            const linkAnchor = document.createElement('a');
            linkAnchor.innerText = `Link: ${cleanUpUrl(ad.link) ?? ''}`;
            linkAnchor.href = ad.link ?? "";
            const descP = document.createElement('p');
            if(ad.description){
                descP.innerText = `Scraped description: ${ad.description}`
            } else if (ad.text) {
                descP.innerText = `Scraped text: ${ad.text}`
                descP.style.fontSize = '8px';
            }

            div.appendChild(linkAnchor);
            div.appendChild(descP);
            cards.push(div);
        })       
    })
    return cards;
}

function filterGridData(gridOptions: GridOptions) {
    if (!dbState) {
        return null;
    }
    const scanData = dbState.data[gridOptions.scanId];
    const scanCounts = dbState.dataCounts[gridOptions.scanId];
    if (!scanData || !scanCounts) {
        return null;
    }

    const filteredData: AllData = {
        adscrape: scanData.adscrape.filter(
            (ad) => gridOptions.websites.includes(ad.website)
        ),
        classify: scanData.classify.filter(
            (ad) =>
                gridOptions.websites.includes(ad.website ?? '') &&
                gridOptions.categories.includes(ad.category ?? ''),
        ),
        contentscrape: scanData.contentscrape.filter(
            (ad) => gridOptions.websites.includes(ad.website),
        ),
    };

    return filteredData;
}
