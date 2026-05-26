import {Chart} from "chart.js/auto"
import { freqChartConfig } from "../../libs/web-interfaceTypes.ts";
import type { ScanTableData } from "@bakalarka/types";
import { getFrequencyChartInfo, getHeatmapInfo } from "./chartPrep.ts";
import { MatrixController, MatrixElement } from "chartjs-chart-matrix";
import ChartDataLabels from 'chartjs-plugin-datalabels';
import { updateSharedStatistics, updateStatistics } from "./statPrep.ts";

Chart.register(MatrixController, MatrixElement);
Chart.register(ChartDataLabels);

export interface MyChartData {
  device: string,
  dateFrom: string,
  dateTo: string
}

let freqChartLeft: Chart | null = null;
let heatChartLeft: Chart | null = null;
let freqChartRight: Chart | null = null;
let heatChartRight: Chart | null = null;

const form = document.getElementById("graphForm") as HTMLFormElement;


form.addEventListener("submit", (e) => {
  e.preventDefault();

  const formValues = new FormData(form);
  const leftChartData = {
    device: (formValues.get('DeviceLeft') as string) ?? 'all',
    dateFrom: (formValues.get('DateFromLeft') as string) ?? '2020-01-01',
    dateTo: (formValues.get('DateToLeft') as string) ?? '2030-01-01'
  }
  const rightChartData = {
    device: (formValues.get('DeviceRight') as string) ?? 'all',
    dateFrom: (formValues.get('DateFromRight') as string) ?? '2020-01-01',
    dateTo: (formValues.get('DateToRight') as string) ?? '2030-01-01'
  }

  drawCharts(leftChartData, rightChartData);
});

export function drawCharts(leftChartData: MyChartData, rightChartData: MyChartData){

  const freqDataLeft = getFrequencyChartInfo(leftChartData);
  const heatDataLeft = getHeatmapInfo(leftChartData,freqDataLeft.cats.reverse());
  const freqDataRight = getFrequencyChartInfo(rightChartData);
  const heatDataRight = getHeatmapInfo(rightChartData,freqDataRight.cats.reverse());

  const leftFreqCanvas = document.getElementById("freqChartLeft") as HTMLCanvasElement;
  const leftHeatCanvas = document.getElementById("heatChartLeft") as HTMLCanvasElement;
  const rightFreqCanvas = document.getElementById("freqChartRight") as HTMLCanvasElement;
  const rightHeatCanvas = document.getElementById("heatChartRight") as HTMLCanvasElement;

  freqChartLeft = drawFrequencyChart(freqChartLeft, leftFreqCanvas, freqDataLeft.freqData);
  heatChartLeft = drawHeatmapChart(heatChartLeft, leftHeatCanvas, heatDataLeft);
  freqChartRight = drawFrequencyChart(freqChartRight, rightFreqCanvas, freqDataRight.freqData);
  heatChartRight = drawHeatmapChart(heatChartRight, rightHeatCanvas, heatDataRight);

  const leftStatDiv = document.getElementById("statDivLeft");
  const rightStatDiv = document.getElementById("statDivRight");
  const centerStatDiv = document.getElementById("statDivCenter");
  updateStatistics(leftChartData, leftStatDiv);
  updateStatistics(rightChartData, rightStatDiv);
  updateSharedStatistics(leftChartData, rightChartData, centerStatDiv);
  
}



//device: string = 'all', DateTo: Date = new Date ('2025-01-01'), DateFrom= new Date('2035-01-01')
function drawFrequencyChart(freqChart: Chart | null,canvas: HTMLCanvasElement, data: any) {
  if(!freqChart) {
    freqChart = new Chart(canvas, {
      type: 'bar',
      data: data,
      options: freqChartConfig,
      
    })
  } else {
    freqChart.data.labels = data.labels;
    if (freqChart.data.datasets[0] && data.datasets[0]) {
      freqChart.data.datasets[0].data = data.datasets[0].data;
    }
    freqChart.update();
  }
  return freqChart;
}

function drawHeatmapChart(heatChart: Chart | null,canvas: HTMLCanvasElement, data: any) {
  if(!heatChart) {
    heatChart = new Chart(canvas, {
      type: 'matrix',
      data: data.data,
      options: data.config
    })
  } else {
    heatChart.data.labels = data.data.labels;
    heatChart.data.datasets[0] = data.data.datasets[0];
    heatChart.options = data.config;
    heatChart.update();
  }
  return heatChart;
}

export function updateSelectDevices(scans: ScanTableData[]) {
    const deviceSelects = [document.getElementById('graphLeftDeviceSelect'),document.getElementById('graphRightDeviceSelect')];

    for(const deviceSelect of deviceSelects)
    {
      const deviceArray: string[] = [...new Set(scans.map(scan => scan.device))];
      deviceSelect!.innerHTML = '';
      const defOption = document.createElement('option');
      defOption.value = 'all';
      defOption.innerText = 'All';
      deviceSelect!.appendChild(defOption);
      
      deviceArray.forEach(device => {
        const option = document.createElement('option');
        option.value = device;
        option.innerText = device;
        deviceSelect!.appendChild(option);
      })
    }
}
