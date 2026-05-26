import { categories } from "@bakalarka/types";
import { getAllClassifiedAds } from "./dataManipulation";
import type { MyChartData } from "./main";
import type { classifiedAd } from "../../libs/web-interfaceTypes";

export function getFrequencyChartInfo(chartData: MyChartData) {


    const ads = getAds(chartData);

    const sortedArray = getCategoryCounts(ads);
    const sortedLabels = sortedArray.map(lab => lab.label);
    const sortedValues = sortedArray.map(lab => lab.value);

   

    return {
        cats: sortedLabels,
        freqData: {
            labels: [...sortedLabels], // makin a copy
            fill: false,

            datasets: [
                {
                    label: 'Count',
                    data: sortedValues,
                    backgroundColor: 'rgba(153, 102, 255, 0.35)',
                    borderColor: 'rgb(135, 75, 255)',
                    borderWidth: 2
                }
            ]
        }
    };
}

export function getCategoryCounts(ads: classifiedAd[]): {label: string, value: number}[] {
    const CategoryAmounts: Record<string, number> = Object.fromEntries(categories.map(category => [category, 0]));

    ads.forEach(ad => {
        if (ad.category) {
            CategoryAmounts[ad.category] = (CategoryAmounts[ad.category] || 0) + 1;
        }
    })

    const adLabels = Object.keys(CategoryAmounts);
    //const adCounts = Object.values(CategoryAmounts);

   

    const combinedArray: { label: string, value: number }[] = [];
    adLabels.forEach(adLabel => {
        combinedArray.push({
            label: adLabel,
            value: CategoryAmounts[adLabel] ?? 0
        })
    })

    const sortedArray = combinedArray.sort((a: { label: string, value: number }, b: { label: string, value: number }) => b.value - a.value);
    return sortedArray;
}

export function getHeatmapInfo(chartData: MyChartData, cats: string[]) {
    const ads = getAds(chartData);
    
    let biggestValue = 0;
    

    const dateFormator = new Intl.DateTimeFormat("en-GB", {
        day: '2-digit',
        month: '2-digit',
    });

    const days = [...new Set(ads.map(ad => dateFormator.format(ad.date)))];

    let matrix: any[] = [];
    days.forEach(day => {
        matrix.push(
            cats.map(cat => {
                const catAds = ads.filter(ad => ad.category == cat && dateFormator.format(ad.date) == day);
                biggestValue = Math.max(biggestValue, catAds.length)
                return { x: day, y: cat, v: catAds.length };
            })
        )
    });

    matrix = matrix.flat();
    console.log(JSON.stringify(matrix));

    const heatChartConfig = {
        plugins: {
            legend: {
                display: false
            },
            tooltip: {
                callbacks: {
                    title() {
                        return ''
                    },
                    label(ctx: any) {
                        const item = ctx.dataset.data[ctx.dataIndex];
                        if (!item) {
                            return `Count: 0`;
                        } else {
                            return `Count: ${item.v}`;
                        }
                    }
                }
            },
            datalabels: {
                color: 'black',
                font: { size: 14 },      
                formatter: (value: any) => value?.v ?? 0,
            }
        },
        scales: {
            x: {
                type: 'category',
                title: {
                    display: true,
                    text: 'Days',
                    color: 'black',
                    font: {
                        size: 16,
                    }
                },
                labels: days,
                grid: {
                    display: false,
                    drawBorder: false
                },
                ticks: {
                    color: "black",
                    font: {
                        size: 15
                    }
                }
            },
            y: {
                type: 'category',
                title: {
                    display: true,
                    text: 'Categories',
                    color: 'black',
                    font: {
                        size: 16,
                    }
                },
                offset: true,
                labels: cats,
                grid: {
                    display: false,
                    drawBorder: false
                },
                ticks: {
                    color: "black",
                    font: {
                        size: 15
                    }
                }
            }
        }
    }

    return {
        data: {
            labels: 'Days',
            datasets: [
                {
                    label: 'Count',
                    data: matrix,
                    barPercentage: 1.0,
                    categoryPercentage: 1.0,
                    backgroundColor(ctx: any) {
                        const item = ctx.dataset.data[ctx.dataIndex];
                        if (!item) return 'hsl(282, 100%, 99%)';
                        const relativeValue = 99 - ((item.v / biggestValue) * 49);
                        return `hsl(282,100%,${relativeValue}%`;
                    },
                    borderColor: 'hsla(276, 100%, 37%, 0.20)',
                    borderWidth: 2,
                    height(c: any) {
                        const a = c.chart.chartArea || {};
                        return (a.bottom - a.top) / cats.length - 1;
                    },
                    width(c: any) {
                        const a = c.chart.chartArea || {};
                        return (a.right - a.left) / days.length - 1;
                    },
                }
            ]
        },
        config: heatChartConfig
    };
}

export function getAds(chartData: MyChartData) {
    let ads = getAllClassifiedAds();
    if (chartData.device !== "all") {
        ads = ads.filter(ad => ad.device == chartData.device);
    }

    const dateFromFormatted = new Date(chartData.dateFrom);
    const dateToFormatted = new Date(chartData.dateTo);
    return ads.filter(ad => ad.date >= dateFromFormatted && ad.date <= dateToFormatted);
}