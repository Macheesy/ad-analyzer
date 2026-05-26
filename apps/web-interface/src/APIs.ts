import z from "zod";


export async function getScans() {
    return await fetch("http://localhost:3000/scans", {
    method: "GET",
    headers: {
      "Content-Type": "application/json"
    },
  });
}

export async function getAdscrape(scanId: number) {
    return await fetch("http://localhost:3000/get-adscrape", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({scanId})
  });
}

export async function getContentscrape(scanId: number) {
    return await fetch("http://localhost:3000/get-contentscrape", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({scanId})
  });
}

export async function getClassification(scanId: number) {
    return await fetch("http://localhost:3000/get-classification", {
    method: "POST",
    headers: {
      "Content-Type": "application/json"
    },
    body: JSON.stringify({scanId})
  });
}

const heartbeatStructureScheme = z.object({
  scrcpyProcess: z.string(),
  devices: z.array(z.string()), 
  netSocketTunnel: z.string(),
})

export async function statusHeartbeat(): Promise<z.infer<typeof heartbeatStructureScheme>> {
  const response = await fetch("http://localhost:3000/status-heartbeat", {
    method: "GET",
    headers: {
      "Content-Type": "application/json"
    },
  });

  if (!response.ok){
      throw new Error(`Failed to check status heartbeat`, {cause: response.statusText});
  }

  return heartbeatStructureScheme.parse(await response.json());
}

export async function startScrcpyServer(): Promise<boolean> {
  try{

    const response = await fetch("http://localhost:3000/start-scrcpy", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      }
    });
    
    if (!response.ok){
      throw new Error(`Failed to start scrcpy server`, {cause: response.statusText});
    }
    
    const data = z.object({result: z.string()}).parse(await response.json());
    console.log(`Response of startscrcpy server: ${data.result}`);
    return data.result === 'ONLINE';
  }
  catch(e) {
    throw new Error(`Failed to send scrcpy server request`, {cause:e});
  }

}

export async function connectTunnel(): Promise<boolean> {
  try{
    const response = await fetch("http://localhost:3000/connect-tunnel", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      }
    });
    
    if (!response.ok){
      throw new Error(`Failed to connect tunnel`, {cause: response.statusText});
    }
    
    const data = z.object({result: z.string()}).parse(await response.json());
    console.log(`Response of connect tunnel: ${data.result}`);
    return data.result === 'ONLINE';
  }
  catch(e) {
    throw new Error(`Failed to send connect tunnel request`, {cause:e});
  }
}

export async function disconnectTunnel(): Promise<boolean> {
  try{
    const response = await fetch("http://localhost:3000/disconnect-tunnel", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      }
    });
    
    if (!response.ok){
      throw new Error(`Failed to disconnect tunnel`, {cause: response.statusText});
    }
    
    const data = z.object({result: z.string()}).parse(await response.json());
    console.log(`Response of disconnect tunnel: ${data.result}`);
    return data.result === 'OFFLINE';
  }
  catch(e) {
    throw new Error(`Failed to send disconnect tunnel request`, {cause:e});
  }
}

export async function runContentScrape(scanId: number, args: {timeout: number, verbose: boolean, workerCount: number}) {
  return await fetch("http://localhost:3000/start-Contentscrape", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        scanId, timeout: args.timeout, verbose: args.verbose, workerCount: args.workerCount
      })
    });
}

export async function runClassification(scanId: number, args: {classifier: string, verbose: boolean}) {
  return await fetch("http://localhost:3000/start-Classification", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        scanId, classifier: args.classifier, verbose: args.verbose
      })
    });
}


export async function runAdscrape() {
  return await fetch("http://localhost:3000/start-Adscrape", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      }
    });
}
