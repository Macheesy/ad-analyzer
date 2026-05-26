import { getAds, getCategoryCounts } from "./chartPrep";
import type { MyChartData } from "./main";

export function updateSharedStatistics(mainChartData: MyChartData, secondaryChartData: MyChartData, div: HTMLElement | null  ) {
    if (!div) return;
    const adsMain = getAds(mainChartData);
    const totalAdCountMain = adsMain.length;

    const adsSecondary = getAds(secondaryChartData);
    const totalAdCountSecondary = adsSecondary.length;

    const categoryCountsMain = getCategoryCounts(adsMain);
    const top5CatsMain = categoryCountsMain.slice(0,5).map(cat => cat.label);
    const categeryProbabilitiesMain = categoryCountsMain.map(category => {
        return {label: category.label, probability: ((category.value/totalAdCountMain))}
    })
    
    
    const categoryCountsSecondary = getCategoryCounts(adsSecondary);
    const top5CatsSecondary = categoryCountsSecondary.slice(0,5).map(cat => cat.label);
    const categeryProbabilitiesSecondary = categoryCountsSecondary.map(category => {
        return {label: category.label, probability: ((category.value/totalAdCountSecondary))}
    })

    const top5CatsOverlapScore = (top5CatsMain.filter(cat => top5CatsSecondary.includes(cat)).length/5)
    const categoryProbabilityIncreases = categeryProbabilitiesMain.map(catMain => {
        const matchingSecondaryCat = categeryProbabilitiesSecondary.find(catSecondary => catSecondary.label == catMain.label);
        if(!matchingSecondaryCat) return {label: catMain.label, probabilityRelativeIncrease: 0, probabiltyAbsoluteIncrease: 0}
       

        let relativeIncrease: string;
        if ((catMain.probability - matchingSecondaryCat.probability) == 0){
            relativeIncrease = 'None';
        } else if(catMain.probability == 0){
            relativeIncrease = '+100%'
        } else if (matchingSecondaryCat.probability ==0){
            relativeIncrease = '-100%'
        } else {
            const incVal = matchingSecondaryCat.probability/catMain.probability;
            if(incVal > 1){
                relativeIncrease = `+${((incVal-1)*100).toPrecision(3)}%`
            } else {
                relativeIncrease= `-${((1-incVal)*100).toPrecision(3)}%`
            }
        }
        return {
            label: catMain.label, 
            probabilityRelativeIncrease: relativeIncrease,
            probabiltyAbsoluteIncrease: (matchingSecondaryCat.probability - catMain.probability)*100,
        };
    })

    const probabilityTable = document.getElementById('statProbabilitiesTableCenter');

    const topkCell = document.getElementById('top5OverlapCell');
    const jsDivergenceCell = document.getElementById('jsDivergenceCell');
    topkCell!.innerText = top5CatsOverlapScore.toString();

    jsDivergenceCell!.innerText = JSDivergence(categeryProbabilitiesMain,categeryProbabilitiesSecondary).toString();


    probabilityTable!.innerHTML = '';
    categoryProbabilityIncreases.forEach(cat => {
        const row = document.createElement('tr');
        const catCell = document.createElement('td');
        const absPCell = document.createElement('td');
        const relPCell = document.createElement('td');

        catCell.innerText = cat.label;
        absPCell.innerText = `${cat.probabiltyAbsoluteIncrease >= 0 ? '+' : ''}${cat.probabiltyAbsoluteIncrease.toPrecision(3).toString()}%`;
        relPCell.innerText = cat.probabilityRelativeIncrease.toString();

        row.appendChild(catCell);
        row.appendChild(absPCell);
        row.appendChild(relPCell);

        probabilityTable?.appendChild(row);
    })


}

function JSDivergence(probsA: {label: string, probability: number}[], probsB: {label: string, probability: number}[]): number {
    const middlePoints = probsA.map(probA => {
        const matchingProb = probsB.find(probB => probA.label == probB.label);
        if(!matchingProb) {
            return {label: probA.label, probability: 0};
        }
        return {label: probA.label, probability: (probA.probability + matchingProb.probability)/2}
    });

    const klDivAM = KLDivergence(probsA,middlePoints);
    const klDivBM = KLDivergence(probsB,middlePoints);

    return klDivAM/2 + klDivBM/2;
}

function KLDivergence(probsA: {label: string, probability: number}[], probsB: {label: string, probability: number}[]): number {
    const klDivCoefs = probsA.map(probA => {
        const matchingProb = probsB.find(probB => probA.label == probB.label);
        if(!matchingProb) {
            return 0;
        }
        if(probA.probability == 0) return 0;
        if(matchingProb.probability == 0) return 0;
        return probA.probability * Math.log2(probA.probability/matchingProb.probability);
    })
    let sum: number = 0;
    klDivCoefs.forEach(coef => {
        sum += coef;
    })
    return sum;
}

export function updateStatistics(chartData: MyChartData,div: HTMLElement | null) {
    if (!div) return;
    const ads = getAds(chartData);
    const totalAdCount = ads.length;
    const categoryCounts = getCategoryCounts(ads);
    const categeryProbabilities = categoryCounts.map(category => {
        return {label: category.label, count: category.value, probability: ((category.value/totalAdCount)*100).toPrecision(5).toString() }
    })
    let probabilityTable: HTMLElement | null;
    let totalAdCell: HTMLElement | null;
    if(div.id == 'statDivLeft') {
        totalAdCell = document.getElementById('totalAdsCellLeft');
        probabilityTable = document.getElementById('statProbabilitiesTableLeft');
    } else {
        totalAdCell = document.getElementById('totalAdsCellRight');
        probabilityTable = document.getElementById('statProbabilitiesTableRight')
    }
    totalAdCell!.innerText = totalAdCount.toString(); 

    probabilityTable!.innerHTML = '';
    categeryProbabilities.forEach(cat => {
         const row = document.createElement('tr');
        const catCell = document.createElement('td');
        const countCell = document.createElement('td');
        const probCell = document.createElement('td');

        catCell.innerText = cat.label;
        countCell.innerText =  cat.count.toString();
        probCell.innerText = `${cat.probability}%`

        row.appendChild(catCell);
        row.appendChild(countCell);
        row.appendChild(probCell);

        probabilityTable?.appendChild(row);
    })
}
