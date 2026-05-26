CREATE TABLE IF NOT EXISTS scans (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    device TEXT NOT NULL,
    scan_date DATE NOT NULL,
    scan_time TIME NOT NULL,
    simple_key TEXT NOT NULL,
    current_stage TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS adscrape_results (
    scan_id INTEGER PRIMARY KEY,
    json_data TEXT,
    FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS contentscrape_results (
    scan_id INTEGER PRIMARY KEY,
    json_data TEXT,
    FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS classification_results (
    scan_id INTEGER PRIMARY KEY,
    json_data TEXT,
    FOREIGN KEY (scan_id) REFERENCES scans(id) ON DELETE CASCADE
);