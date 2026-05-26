# Advertisement Analyzer

A modular pipeline serving as an experimental environment to determine whether auditory stimuli have an observable influence on displayed advertisements on surrounding mobile devices.

The pipeline consists of the following modules:

* `adscrape` - (Also addressed as Advertisement Discovery) Instruments an Android device to scroll predefined websites (CNN.com, MSN.com, Novinky.cz) and gather advertisements. This is done either by parsing the website's DOM or by intercepting auction HTTP requests.
* `contentscrape` - Navigates to each of the websites scanned by the previous module and attempts to gather information about the website that could provide clues for identification, such as the description meta attribute, the website's title,, or stripped HTML.
* `classification` - The gathered data is provided to this module, which hosts two AI classifiers, a local zero-shot model and a large language model, which categorize the classification into predefined categories.
* `stimulidelivery` - Module used to initiate playback of recorded conversations; includes the option to play the audio through the host device's external speaker or the mobile phone's loudspeaker.

The project consists of the following extensions:

* `web-interface` - A user interface that enables the execution of individual pipeline modules through an interactive web environment.
* `backend-server` - Communication layer between the browser interface and the pipeline

## Installation & Requirements

### PlayWright Requirements:

- Node.js: latest 20.x, 22.x or 24.x. 
- Windows 11+, Windows Server 2019+, or Windows Subsystem for Linux (WSL). 
- macOS 14 (Ventura) or later. 
- Debian 12 / 13, Ubuntu 22.04 / 24.04 (x86-64 or arm64).

### Linux installation (This process was tested on a fresh Ubuntu 24 LTS iso on the 6th of May 2026) following commands are input into the terminal:

1. Install ADB -> `sudo apt update` -> `sudo apt install android-tools-adb`
2. Make sure to have npm -> `sudo apt install npm`
3. make sure to have a recent version of NodeJS -> `sudo npm install -g n` -> `sudo n stable`
4. Install dependencies using npm in the root folder -> `npm install`
5. build local libraries -> `npm run build`
6. start interface -> `npm run start`
7. (If you want to use LLM classification, you have to add the API key: `echo "export OPENAI_API_KEY='yourkey'" >> ~/.zshrc -> source ~/.zshrc` )

### Windows 11 installation (This process was tested on a Win11 iso on the 7th of May 2026) following commands are input into Windows PowerShell.

1. Install ADB -> `winget install Google.PlatformTools`
2. Install Node and Npm -> `winget install OpenJS.NodeJS.LTS`
3. Make npm executable -> `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`
4. Install the x64 Windows Runtime libraries https://learn.microsoft.com/en-us/cpp/windows/latest-supported-vc-redist?view=msvc-170#latest-supported-redistributable-version
5. Install dependencies using npm in the root folder -> `npm install`
6. build local libraries -> `npm run build`
7. start interface -> `npm run start`
8. (If you want to use LLM classification, you have to add the API key `setx OPENAI_API_KEY "<yourkey>"`)

## Usage

### Web Interface

Running `npm start` from the root directory concurrently launches both the backend and frontend servers.

The website contains three dashboards:

#### Advertisement Discovery

Once a device is successfully connected via ADB (signified by the green indicator), the Run scan button becomes available. Scans are further described in the Advertisement Discovery section. The Adscrape dashboard also enables connecting a mirroring service using the `scrcpy` tool (see: https://github.com/Genymobile/scrcpy). Pressing the start mirroring server attempts to push the mirroring server over to the mobile phone.

#### Content and Classification

This tab features a collection of the individual scan runs. You may select both content scraping and subsequent content classification from this dashboard, with custom parameters, as described in the sections below.

Each scan may be inspected to see advertisement-level information.

#### Visualisation

This tab enables a summarized overview of classified scan runs, featuring comparable metrics and advertisement distributions.

### Advertisement Discovery

Using `npm start -w adscrape` from the root directory will launch this module.

Requires USB debugging enabled and a running Chrome instance on the mobile phone.

The app attempts to sequentially crawl three websites (Novinky.cz, MSN.com, and CNN.com) and collect their advertisements using both DOM parsing and Network Intercepting.

After it's done parsing, an isolated browser will start navigating to each of the advertisements collected. This is done to resolve tracking links with short expiry dates to proper landing page domains.

### Content Scrape

Usage: `npm start -w contentscrape <scanID> [workerCount] [verbose]`

Arguments (Strict Order):
  1. scanID       (Number)  Required. The ID of the scan run to scrape.
  2. workerCount  (Number)  Optional. Number of parallel workers (Default: 1).
  3. verbose      (String)  Optional. 'true' (default) or 'false'.

Example: `npm start -w contentscrape 11 6 false`

 As the scanID argument suggests, an advertisement-discovery scan must already be written to the SQLite database for this application to be usable. The `workerCount` parameter, enables the application to conduct parallel website feature extraction, it is set to 1 by default.

The application will visit each collected landing page and inspect its data, extracting relevant features to be used in the following module. An additional worker count parameter may be specified to allow for parallel data collection throughout websites (As this application does not conduct any kind of memory checks, setting the number too high might lead to memory issues) timeout parameter can be specified to set a maximum timeout window for data extraction in case any website causes trouble.

### Classification

Usage: `npm start -w classification <scanID> [classifier] [verbose]`

Arguments (Strict Order):
  1. scanID      (Number)  The ID to process.
  2. classifier  (String)  'zs' (default), 'gpt', or 'both'.
  3. verbose     (String)  'true' (default) or 'false'.

Example: `npm start -w classification 11 gpt false`

Executes a classification pipeline that, by default, firstly launches a local zero-shot model, which, depending on its confidence score and the parameters, might pass the input to an OpenAI GPT model, as this model is paid, an API key is required; this is only available with the optional parameter.

### Stimuli Delivery

Using `npm start -w stimulidelivery` will launch the stimuli delivery module, which is used to play audio files from both the external speaker or the internal speaker of the mobile phone.

### Data persisance

All data is being stored to SQLite databases inside /data/*.db, the specific database to read can be altered by changing the `DBFILE` constant in `/apps/database/src/main.ts`
