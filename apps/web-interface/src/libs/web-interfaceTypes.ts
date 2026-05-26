export const freqChartConfig = {
  plugins: {
    legend: {
      display: false
    }
  },
  indexAxis: 'y' as const,
  maintainAspectRatio: false,
  scales: {
    x: {
      beginAtZero: true,
      grid: {
        color: 'rgba(0, 0, 0, 0.1)'
      },
      ticks: {
        color: "black",
        font: {
          size: 15
        }
      },
      title: {
          display: true,
          text: 'Frequency',
          color: 'black',
          font: {
              size: 16,
          }
        },
    },
    y: {
      grid: {
        display: false
      },
      ticks: {
        color: "black",
        font: {
          size: 16
        }
      },
      title: {
        display: true,
        text: 'Categories',
        color: 'black',
        font: {
            size: 16,
        }
      },
    }
  }
}

export interface classifiedAd {
  device: string,
  date: Date,
  category: string
}