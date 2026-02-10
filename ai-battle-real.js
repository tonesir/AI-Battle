const { chromium } = require('playwright');
const Parser = require('rss-parser');
const path = require('path');
const parser = new Parser();

function delay(time) {
    return new Promise(resolve => setTimeout(resolve, time));
}

function withTimeout(promise, ms, label) {
    let timeoutId;
    const timeout = new Promise((_, reject) => {
        timeoutId = setTimeout(() => reject(new Error(label)), ms);
    });
    return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}

// --- NEWS FETCHING ---
// --- NEWS FETCHING ---
async function fetchNews() {
    console.log("Fetching RSS Feeds (Yahoo TW, Seeking Alpha, CNBC, Economist)...");
    const newsData = { tw: [], us: [], global: [], economist: [] };

    // Helper to process RSS items
    const processItem = (item) => {
        let title = item.title;
        // Prioritize full content (item.content) over snippet
        let snippet = item.content || item.description || item.contentSnippet || "";

        // Clean up snippets
        if (snippet) {
            // Remove HTML tags if any (basic regex)
            snippet = snippet.replace(/<[^>]*>?/gm, '');
            // Decode simple entities
            snippet = snippet.replace(/&nbsp;/g, ' ').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
            // Truncate (Increased to 1500 for better analysis context)
            snippet = snippet.substring(0, 1500);
            if (snippet.length >= 1500) snippet += "...";
        }
        return { title, snippet };
    };

    // 1. Taiwan: Yahoo Kimo Stock News (Market Dynamics)
    try {
        const feedTW = await parser.parseURL('https://tw.stock.yahoo.com/rss?category=tw-market');
        newsData.tw = feedTW.items.slice(0, 10).map(processItem);
    } catch (e) {
        console.error("TW Yahoo Error:", e.message);
        newsData.tw.push({ title: "無法取得 Yahoo 股市新聞", snippet: "Check connection" });
    }

    // 2. US: Seeking Alpha (Trending News)
    try {
        const feedUS = await parser.parseURL('https://seekingalpha.com/market_currents.xml');
        newsData.us = feedUS.items.slice(0, 10).map(processItem);
    } catch (e) {
        console.error("Seeking Alpha Error:", e.message);
        newsData.us.push({ title: "Unable to fetch SA News", snippet: "Check connection" });
    }

    // 3. Global: CNBC World News
    try {
        const feedGlobal = await parser.parseURL('https://www.cnbc.com/id/100727362/device/rss/rss.html');
        newsData.global = feedGlobal.items.slice(0, 10).map(processItem);
    } catch (e) {
        console.error("CNBC Global Error:", e.message);
        newsData.global.push({ title: "Unable to fetch CNBC", snippet: "Check connection" });
    }

    // 4. Economist: Business
    try {
        const feedEco = await parser.parseURL('https://www.economist.com/business/rss.xml');
        newsData.economist = feedEco.items.slice(0, 10).map(processItem);
    } catch (e) {
        console.error("Economist Error:", e.message);
        newsData.economist.push({ title: "Unable to fetch Economist", snippet: "Check connection" });
    }

    return newsData;
}

// --- UI SETUP ---
async function setupControlPanel(context, newsData) {
    const page = await context.newPage();
    await page.evaluate(() => window.resizeTo(900, 700));

    // Convert news arrays to HTML lists
    const generateList = (items, type) => {
        if (!items || items.length === 0) return '';
        // Filter out error messages
        const realItems = items.filter(item => {
            const title = item.title || '';
            return !title.includes('無法取得') && 
                   !title.includes('Unable to fetch') && 
                   !title.includes('Check connection');
        });
        if (realItems.length === 0) return '';
        return realItems.map(item =>
            `<div class="news-item" onclick="selectTopic(this)" data-topic="${item.title}" data-snippet="${item.snippet.replace(/"/g, '&quot;')}">
                <div class="news-title">${item.title}</div>
                ${item.snippet ? `<div class="news-snippet">${item.snippet}</div>` : ''}
            </div>`
        ).join('');
    };

    // Helper function to check if data has real content (not just error messages)
    const hasRealContent = (data) => {
        if (!data || data.length === 0) return false;
        // Filter out error messages
        const realItems = data.filter(item => {
            const title = item.title || '';
            return !title.includes('無法取得') && 
                   !title.includes('Unable to fetch') && 
                   !title.includes('Check connection');
        });
        return realItems.length > 0;
    };

    // Define tab configurations
    const tabs = [
        { id: 'tw', name: 'TW Market Dynamics', icon: '🇹🇼', data: newsData.tw },
        { id: 'us', name: 'SA Trending', icon: '🇺🇸', data: newsData.us },
        { id: 'global', name: 'CNBC Global', icon: '🌍', data: newsData.global },
        { id: 'economist', name: 'Economist', icon: '📖', data: newsData.economist }
    ];

    // Filter out tabs with no real content (excluding error messages)
    const activeTabs = tabs.filter(tab => hasRealContent(tab.data));
    
    // Generate tab buttons HTML (only for non-empty tabs)
    const tabsHeaderHTML = activeTabs.map((tab, index) => 
        `<button id="btn-${tab.id}" class="tab-btn ${index === 0 ? 'active' : ''}" onclick="openTab('${tab.id}')">${tab.icon} ${tab.name}</button>`
    ).join('\n                ');

    // Generate tab content HTML (only for non-empty tabs)
    const tabsContentHTML = activeTabs.map((tab, index) => 
        `<div id="${tab.id}" class="tab-content ${index === 0 ? 'active' : ''}">
                ${generateList(tab.data, tab.id)}
            </div>`
    ).join('\n            ');

    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>AI Battle Command Center</title>
        <style>
            @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;800&display=swap');
            
            body { 
                font-family: 'Inter', sans-serif; 
                margin: 0; 
                padding: 0; 
                background: linear-gradient(135deg, #1e3c72 0%, #2a5298 100%); 
                color: #333; 
                height: 100vh;
                overflow: hidden;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
            }

            .main-card {
                background: rgba(255, 255, 255, 0.95);
                backdrop-filter: blur(10px);
                border-radius: 16px;
                padding: 20px 30px;
                width: 90%;
                max-width: 800px;
                height: 90vh;
                max-height: 600px;
                box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.37);
                display: flex;
                flex-direction: column;
                gap: 15px;
            }

            h1 { 
                text-align: center; color: #1a1a1a; margin: 0;
                font-size: 24px; font-weight: 800; letter-spacing: -0.5px;
                flex-shrink: 0;
            }

            /* TABS STYLES */
            .tabs-header {
                display: flex;
                gap: 10px;
                border-bottom: 2px solid #eee;
                margin-bottom: 10px;
            }
            
            .tab-btn {
                padding: 10px 20px;
                background: none;
                border: none;
                border-bottom: 3px solid transparent;
                font-weight: 600;
                color: #6c757d;
                cursor: pointer;
                transition: all 0.2s;
                font-size: 14px;
            }
            
            .tab-btn:hover { color: #3498db; }
            
            .tab-btn.active {
                color: #3498db;
                border-bottom-color: #3498db;
            }

            .tab-content {
                display: none;
                flex: 1;
                overflow-y: auto;
                animation: fadeIn 0.3s ease;
            }
            
            .tab-content.active { display: block; }
            
            @keyframes fadeIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }

            .news-item {
                background: white;
                padding: 12px;
                margin-bottom: 8px;
                border-radius: 8px;
                cursor: pointer;
                transition: all 0.2s;
                border: 1px solid #eee;
                box-shadow: 0 1px 2px rgba(0,0,0,0.05);
            }

            .news-item:hover {
                transform: translateY(-2px);
                border-color: #3498db;
                box-shadow: 0 4px 6px rgba(52, 152, 219, 0.2);
            }

            .news-title { font-weight: 600; font-size: 14px; color: #2c3e50; margin-bottom: 4px; }
            .news-snippet { font-size: 11px; color: #666; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }

            .config-section {
                flex-shrink: 0;
                border-top: 1px solid #eee;
                padding-top: 15px;
            }

            label { display: block; margin-bottom: 5px; font-weight: 600; font-size: 13px; color: #495057; }
            input[type="text"] { 
                width: 100%; padding: 12px; margin-bottom: 12px; border: 2px solid #e9ecef; 
                border-radius: 8px; font-size: 15px; font-family: 'Inter', sans-serif; box-sizing: border-box; 
            }
            input[type="text"]:focus { outline: none; border-color: #3498db; }

            .controls-row { display: flex; gap: 15px; align-items: flex-end; }
            select { flex: 1; padding: 12px; border: 2px solid #e9ecef; border-radius: 8px; font-size: 15px; background: white; }
            button#startBtn { 
                flex: 2; padding: 14px; background: linear-gradient(135deg, #11998e 0%, #38ef7d 100%); 
                color: white; border: none; border-radius: 8px; font-size: 16px; font-weight: 800; 
                cursor: pointer; box-shadow: 0 4px 6px rgba(0,0,0,0.1); 
            }
            button#startBtn:hover { filter: brightness(1.1); }
        </style>
        <script>
            function openTab(tabName) {
                // Hide all contents
                document.querySelectorAll('.tab-content').forEach(el => el.classList.remove('active'));
                // Deactivate all buttons
                document.querySelectorAll('.tab-btn').forEach(el => el.classList.remove('active'));
                
                // Show specific content
                document.getElementById(tabName).classList.add('active');
                // Activate specific button
                document.getElementById('btn-' + tabName).classList.add('active');
            }

            function selectTopic(element) {
                const text = element.getAttribute('data-topic');
                const snippet = element.getAttribute('data-snippet');
                
                document.getElementById('topic').value = text;
                document.getElementById('newsContent').value = snippet; 
                
                // Visual feedback
                document.querySelectorAll('.news-item').forEach(el => {
                    el.style.borderColor = '#eee';
                    el.style.backgroundColor = 'white';
                });
                
                element.style.borderColor = '#3498db';
                element.style.backgroundColor = '#f0f7ff';
            }
        </script>
    </head>
    <body>
        <div class="main-card">
            <h1>AI Battle Command Center</h1>
            
            <!-- TABS HEADER -->
            <div class="tabs-header">
                ${tabsHeaderHTML}
            </div>

            <!-- TABS CONTENT -->
            ${tabsContentHTML}

            <div class="config-section">
                <label for="topic">Discussion Topic</label>
                <input type="text" id="topic" placeholder="Select a topic above or type your own..." value="">
                <input type="hidden" id="newsContent" value="">

                <div class="controls-row">
                    <div style="flex:1">
                        <label for="direction">Focus</label>
                        <select id="direction">
                            <option value="investment" selected>Investment & Stocks</option>
                            <option value="engineering">Engineering & Tech R&D</option>
                            <option value="creative">Creative Ideation</option>
                            <option value="humanities">Humanities & Literacy</option>
                        </select>
                    </div>
                    <div style="flex:1">
                        <label for="rounds">Length</label>
                        <select id="rounds">
                            <option value="5">5 Exchanges</option>
                            <option value="10" selected>10 Exchanges</option>
                            <option value="15">15 Exchanges</option>
                            <option value="20">20 Exchanges</option>
                        </select>
                    </div>
                    <button id="startBtn">START BATTLE ⚔️</button>
                </div>
            </div>
        </div>
    </body>
    </html>
    `;

    await page.setContent(htmlContent);
    await page.bringToFront();

    const result = await page.evaluate(() => {
        return new Promise(resolve => {
            document.getElementById('startBtn').onclick = () => {
                const topic = document.getElementById('topic').value;
                const rounds = document.getElementById('rounds').value;
                const direction = document.getElementById('direction').value;
                const newsContent = document.getElementById('newsContent').value;

                if (!topic) {
                    alert("Please enter a topic or select one from the news!");
                    return;
                }
                document.body.innerHTML = "<div style='display:flex;height:100vh;justify-content:center;align-items:center;background:#fff;'><h1>Battle Initializing... 🚀</h1></div>";
                resolve({ topic, rounds: parseInt(rounds), newsContext: newsContent, direction });
            };
        });
    });

    return result;
}

async function askContinuePanel(context) {
    const page = await context.newPage();
    // Resize to smaller window as requested
    await page.evaluate(() => window.resizeTo(500, 350));

    const htmlContent = `
    <!DOCTYPE html>
    <html>
    <head>
        <title>Battle Finished</title>
        <style>
             body { font-family: 'Segoe UI', sans-serif; padding: 20px; background: #f8f9fa; text-align: center; }
            .container { background: white; padding: 30px; border-radius: 12px; box-shadow: 0 4px 15px rgba(0,0,0,0.1); }
            h1 { color: #27ae60; margin-bottom: 20px; }
            p { margin-bottom: 30px; color: #7f8c8d; }
            select { padding: 10px; width: 60%; margin-bottom: 15px; border-radius: 5px; border: 1px solid #ddd; }
            .btn-group { display: flex; flex-direction: column; gap: 10px; }
            button { padding: 12px; border: none; border-radius: 6px; font-size: 15px; cursor: pointer; font-weight: 600; }
            .continue { background: #3498db; color: white; }
            .continue:hover { background: #2980b9; }
            .end { background: #e74c3c; color: white; }
            .end:hover { background: #c0392b; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>Session Paused</h1>
            <p>The scheduled rounds have completed.</p>
            
            <div class="btn-group">
                <div>
                    <select id="extraRounds">
                        <option value="1">Extend +1 Round</option>
                        <option value="3">Extend +3 Rounds</option>
                        <option value="5">Extend +5 Rounds</option>
                        <option value="10">Extend +10 Rounds</option>
                    </select>
                    <br>
                    <button class="continue" id="contBtn">Continue Battle</button>
                </div>
                <hr style="width:100%; border:0; border-top:1px solid #eee; margin: 15px 0;">
                <button class="end" id="endBtn">End Debate & Close</button>
            </div>
        </div>
    </body>
    </html>
    `;

    await page.setContent(htmlContent);

    const result = await page.evaluate(() => {
        return new Promise(resolve => {
            document.getElementById('contBtn').onclick = () => {
                const rounds = document.getElementById('extraRounds').value;
                document.body.innerHTML = "<h1>Resuming...</h1>";
                resolve({ action: 'continue', rounds: parseInt(rounds) });
            };
            document.getElementById('endBtn').onclick = () => {
                document.body.innerHTML = "<h1>Closing...</h1>";
                resolve({ action: 'end' });
            };
        });
    });

    await delay(1000);
    await page.close();
    return result;
}

process.on('unhandledRejection', (reason) => {
    console.error('[FATAL] Unhandled Promise Rejection:', reason);
});

process.on('uncaughtException', (err) => {
    console.error('[FATAL] Uncaught Exception:', err);
});

(async () => {
    try {
    // 0. Pre-fetch News concurrently to save time
    const newsPromise = fetchNews();

    // 1. Launch Browser with Stealth Settings
    console.log("Launching Browser in Stealth Mode...");
    const userDataDir = path.join(__dirname, 'user_data');

    const context = await chromium.launchPersistentContext(userDataDir, {
        headless: false,
        channel: 'chrome',
        args: [
            '--disable-blink-features=AutomationControlled',
            '--no-sandbox',
            '--disable-infobars'
        ],
        ignoreDefaultArgs: ['--enable-automation'],
        viewport: null
    });

    await context.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', {
            get: () => undefined,
        });
    });

    // 2. Open Pages Side-by-Side
    console.log("Setting up Side-by-Side view...");
    let launcher = context.pages()[0];
    if (!launcher) {
        launcher = await context.newPage();
    }
    await launcher.goto('about:blank');

    // Open ChatGPT on the Left
    const [pageGPT] = await Promise.all([
        context.waitForEvent('page'),
        launcher.evaluate(() => window.open('https://chatgpt.com', 'gpt', 'width=600,height=900,left=0,top=0'))
    ]);

    // Open Gemini on the Right
    const [pageGemini] = await Promise.all([
        context.waitForEvent('page'),
        launcher.evaluate(() => window.open('https://gemini.google.com', 'gemini', 'width=600,height=900,left=600,top=0'))
    ]);

    // 3. Launch Control Panel
    console.log("Waiting for news...");
    const newsData = await newsPromise;
    console.log("Opening Control Panel...");

    console.log("Opening Control Panel...");

    let { topic, rounds, newsContext, direction } = await setupControlPanel(context, newsData);

    // Close the launcher tab to avoid extra blank tabs.
    await launcher.close();

    console.log(`Starting Battle! Topic: ${topic}, Rounds: ${rounds}, Direction: ${direction}`);

    // DYNAMIC SYSTEM INSTRUCTION BASED ON DIRECTION
    let instruction = "";
    if (direction === 'investment') {
        instruction = `
    [CRITICAL INSTRUCTION]: 
    1. Focus STRICTLY on **Investment Strategy** and **Individual Stock Analysis**.
    2. Detailed analysis of how this news impacts specific companies, sectors, or market trends.
    3. Avoid generalities; provide concrete, actionable insights.`;
    } else if (direction === 'engineering') {
        instruction = `
    [CRITICAL INSTRUCTION]: 
    1. Focus STRICTLY on **Engineering Applications** and **Technical R&D**.
    2. Analyze the technical feasibility, architectural challenges, and implementation details.
    3. Discuss specific technologies, protocols, or engineering principles involved.`;
    } else if (direction === 'creative') {
        instruction = `
    [CRITICAL INSTRUCTION]: 
    1. Focus STRICTLY on **Creative Ideation** and **Future Scenarios**.
    2. Brainstorm innovative use cases, future possibilities, and "what if" scenarios.
    3. Be imaginative and explore unconventional angles.`;
    } else if (direction === 'humanities') {
        instruction = `
    [CRITICAL INSTRUCTION]: 
    1. Focus STRICTLY on **Humanities**, **Ethics**, and **Social Impact**.
    2. Analyze the cultural implications, ethical dilemmas, and societal changes.
    3. Discuss the human element, history, and philosophical perspective.`;
    }

    // INITIAL SYSTEM NOTE
    let lastMessage = `Let's have a professional debate about: ${topic}. 
    ${instruction}`;

    // Inject News Context if available
    if (newsContext) {
        lastMessage += `\n\n[News Article (Source Material)]: ${newsContext}\n\nBased on the above news, please start your analysis.`;
    } else {
        lastMessage += `\n\nYou start. Keep your intro short.`;
    }

    lastMessage += `\n\n[System Note: This debate is scheduled for ${rounds} rounds/exchanges.]`;
    let roundCounter = 1;

    // 4. The Battle Loop (While True for extension support)
    while (true) {

        // Execute the batch of rounds
        for (let i = 0; i < rounds; i++) {
            console.log(`\n=== Exchange ${roundCounter} ===`);

            // --- GEMINI TURN ---
            // Construct Prompt
            let geminiPrompt = `\n\n[System Note: Round ${roundCounter}/${rounds}. Remember to focus on **${direction.toUpperCase()}** aspects.`;
            // Check if this is the ABSOLUTE final round of the current batch
            if (i === rounds - 1) {
                geminiPrompt += " This is the FINAL round of this session. Please provide a COMPREHENSIVE CONCLUSION. You may write a longer response to fully summarize your stance.]";
            } else {
                geminiPrompt += " Please keep your response concise (under 200 words).]";
            }

            let payloadForGemini = lastMessage + geminiPrompt;
            console.log(`Sending to Gemini (Round ${roundCounter})...`);

            await pageGemini.bringToFront();
            await delay(1000);

            // --- GEMINI INPUT LOGIC ---
            const previousGeminiText = await getGeminiLatestText(pageGemini);
            await interactWithGemini(pageGemini, payloadForGemini);
            // Result is stored in 'lastMessage'
            let geminiRaw = "Error: No response found.";
            try {
                geminiRaw = stripSystemNotes(await withTimeout(
                    getGeminiResponse(pageGemini, previousGeminiText),
                    130000,
                    "Gemini response timeout"
                ));
            } catch (e) {
                console.log("[DEBUG] Gemini response timeout, proceeding to GPT.");
            }
            if (geminiRaw && !geminiRaw.startsWith("Error:")) {
                lastMessage = geminiRaw;
            } else {
                console.log("[DEBUG] Gemini response not captured, proceeding with last message.");
            }
            console.log("Gemini says:", lastMessage.substring(0, 50) + "...");


            // --- CHATGPT TURN ---
            // Construct Prompt
            let gptPrompt = `\n\n[System Note: Round ${roundCounter}/${rounds}. Remember to focus on **${direction.toUpperCase()}** aspects.`;
            if (i === rounds - 1) {
                gptPrompt += " This is the FINAL round of this session. Please provide a COMPREHENSIVE CONCLUSION. You may write a longer response to fully summarize your stance.]";
            } else {
                gptPrompt += " Please keep your response concise (under 200 words).]";
            }

            let payloadForGPT = lastMessage + gptPrompt;
            console.log(`Sending to ChatGPT (Round ${roundCounter})...`);

            await pageGPT.bringToFront();
            // --- GPT INPUT LOGIC ---
            await interactWithGPT(pageGPT, payloadForGPT);
            lastMessage = stripSystemNotes(await getGPTResponse(pageGPT));
            console.log("ChatGPT says:", lastMessage.substring(0, 50) + "...");

            roundCounter++;
        }

        // Batch finished. Ask to continue.
        console.log("Batch finished. Asking user...");
        const nextAction = await askContinuePanel(context);

        if (nextAction.action === 'end') {
            console.log("Debate Ended. Closing session...");
            await context.close();
            process.exit(0);
        } else {
            const addedRounds = nextAction.rounds;
            rounds = addedRounds; // Set the loop limit for the next 'for' iteration
            console.log(`Extending debate by ${addedRounds} rounds/exchanges...`);

            // INJECT EXTENSION NOTE
            lastMessage += `\n\n[System Note: The debate has been extended by ${addedRounds} more rounds/exchanges. Please continue the discussion.]`;
            // Loop continues
        }
    }
    } catch (err) {
        console.error('[FATAL] Main loop crashed:', err);
        // Keep process alive to allow inspecting the browser state.
        // eslint-disable-next-line no-constant-condition
        while (true) {
            await delay(1000);
        }
    }
})();


// --- HELPER FUNCTIONS (To keep main loop clean) ---

async function interactWithGemini(page, text) {
    const GEMINI_INPUT_SELECTORS = ['.ql-editor', '[contenteditable="true"]', 'rich-textarea > div', 'div[role="textbox"]'];
    let inputFound = false;
    for (let attempt = 0; attempt < 3; attempt++) {
        for (const selector of GEMINI_INPUT_SELECTORS) {
            try {
                if (await page.isVisible(selector)) {
                    await page.click(selector);
                    await delay(500);
                    await page.keyboard.press('Control+A');
                    await page.keyboard.press('Backspace');
                    await page.fill(selector, text);
                    inputFound = true;
                    break;
                }
            } catch (e) { }
        }
        if (inputFound) break;
        await delay(2000);
    }
    if (!inputFound) {
        await page.keyboard.press('Tab');
        await delay(500);
        await page.keyboard.insertText(text);
    }
    await delay(1000);
    await page.keyboard.press('Enter');
}

async function getGeminiLatestText(page) {
    const selectors = [
        'model-response',
        'div.markdown',
        'div.response-content',
        'div[data-test-id="response"]',
        'div[role="article"]',
        'div[class*="response"]',
        'div[class*="message"]',
        'div[class*="markdown"]'
    ];
    try {
        const text = await page.evaluate((selList) => {
            const candidates = [];
            const isVisible = (el) => {
                const style = window.getComputedStyle(el);
                return style && style.visibility !== 'hidden' && style.display !== 'none' && el.offsetParent !== null;
            };
            const isInputRelated = (el) => el.closest('rich-textarea, textarea, [contenteditable="true"], form');
            selList.forEach((sel) => {
                document.querySelectorAll(sel).forEach((el) => {
                    if (!isVisible(el)) return;
                    if (isInputRelated(el)) return;
                    const t = (el.innerText || '').trim();
                    if (t.length >= 50) candidates.push(t);
                });
            });
            return candidates.length ? candidates[candidates.length - 1] : "";
        }, selectors);
        return text || "";
    } catch (e) {
        return "";
    }
}

async function isGeminiGenerating(page) {
    try {
        return await page.evaluate(() => {
            const selectors = [
                'button[aria-label*="Stop"]',
                'button[aria-label*="停止"]',
                '[data-testid*="stop"]',
                '[aria-label*="Stop generating"]',
                '[aria-label*="停止生成"]'
            ];
            return selectors.some((sel) => document.querySelector(sel));
        });
    } catch (e) {
        return false;
    }
}

async function getGeminiResponse(page, previousText = "") {
    console.log("Waiting for Gemini response...");
    await delay(1000);
    const waitStart = Date.now();
    const maxWaitMs = 120000;
    let latestText = await getGeminiLatestText(page);
    while ((Date.now() - waitStart) < maxWaitMs) {
        const generating = await isGeminiGenerating(page);
        if (!generating && latestText && latestText !== previousText) {
            break;
        }
        await delay(1000);
        latestText = await getGeminiLatestText(page);
    }
    if (!latestText || latestText === previousText) {
        console.log("[DEBUG] getGeminiResponse: timeout waiting for new response.");
        return "Error: No response found.";
    }
    console.log("Watching stability...");
    let stableCycles = 0;
    let lastLen = 0;
    for (let w = 0; w < 20; w++) { // 40s max
        await delay(2000);
        const currentText = await getGeminiLatestText(page);
        if (currentText.length > 20 && currentText.length === lastLen) {
            stableCycles++;
            if (stableCycles >= 2) break;
        } else {
            stableCycles = 0;
            lastLen = currentText.length;
        }
    }

    let txt = await getGeminiLatestText(page);
    if (txt) {
        txt = txt.replace(/^Evaluating.*\n?/i, "").replace(/^Examining.*\n?/i, "");
        return txt.trim();
    }
    return "Error: No response found.";
}

async function interactWithGPT(page, text) {
    const GPT_INPUT_SELECTOR = '#prompt-textarea';
    const GPT_SEND_BUTTON = '[data-testid="send-button"]';

    console.log("[DEBUG] interactWithGPT: Waiting for input selector...");
    try {
        const inputElement = await page.waitForSelector(GPT_INPUT_SELECTOR, { timeout: 10000 });
        console.log("[DEBUG] interactWithGPT: Input found. Clicking...");
        await inputElement.click();
        await delay(500);
        // Clear input safely
        await page.keyboard.press('Control+A');
        await page.keyboard.press('Backspace');
        await delay(500);

        console.log("[DEBUG] interactWithGPT: Typing text...");
        await page.keyboard.insertText(text);
        await delay(1000);

        // Preference: Press ENTER to send (more reliable than click)
        console.log("[DEBUG] interactWithGPT: Pressing Enter to send...");
        await page.keyboard.press('Enter');

        await delay(2000);

        // Check if it's actually generating (Stop button should appear)
        const stopButtonSelector = '[aria-label="Stop generating"], [data-testid="stop-button"]';
        if (await page.isVisible(stopButtonSelector)) {
            console.log("[DEBUG] interactWithGPT: Generation started (Stop button visible).");
        } else {
            // Fallback: Click send if still visible
            if (await page.isVisible(GPT_SEND_BUTTON)) {
                console.log("[DEBUG] interactWithGPT: Enter didn't work? Send button still visible. Clicking...");
                await page.click(GPT_SEND_BUTTON);
            }
        }
    } catch (e) {
        console.error("[ERROR] interactWithGPT Failed:", e);
    }
}

async function getGPTResponse(page) {
    console.log("Waiting for ChatGPT response...");
    await delay(1000);

    // We already confirmed Stop button appears in interactWithGPT.
    // So we just wait for it to disappear.
    const stopButtonSelector = '[aria-label="Stop generating"], [data-testid="stop-button"]';

    console.log("[DEBUG] getGPTResponse: Waiting for generation to finish (Stop button to disappear)...");
    try {
        // Wait for it to be visible first (sanity check, usually already is)
        await page.waitForSelector(stopButtonSelector, { timeout: 5000 }).catch(() => console.log("Stop button not seen initially (maybe already done?)"));

        // Wait for it to disappear
        await page.waitForSelector(stopButtonSelector, { state: 'detached', timeout: 120000 });
        console.log("[DEBUG] getGPTResponse: Stop button disappeared. Generation likely done.");
    } catch (e) {
        console.log("[DEBUG] getGPTResponse: Timeout waiting for Stop button detach. Moving on...", e.message);
    }

    await delay(2000);

    // Scrape recent
    const responses = await page.$$eval('[data-message-author-role="assistant"] .markdown', (els) => els.map(e => e.innerText));
    return responses.length > 0 ? responses[responses.length - 1] : "Error: No response.";
}

function stripSystemNotes(text) {
    if (!text) return "";
    return text.replace(/\[System Note:[\s\S]*?\]/gi, "").trim();
}
