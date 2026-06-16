document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('search-form');
    const input = document.getElementById('postcode-input');
    const searchBtn = document.getElementById('search-btn');
    const errorMessage = document.getElementById('error-message');
    const resultsSection = document.getElementById('results-section');
    
    const displayPostcode = document.getElementById('display-postcode');
    const displayRegion = document.getElementById('display-region');
    const displayNetworkType = document.getElementById('display-network-type');
    const displayEnvironment = document.getElementById('display-environment');
    const winnerName = document.getElementById('winner-name');
    const networksGrid = document.getElementById('networks-grid');

    // Diagnostics Elements
    const diagBtn = document.getElementById('diagnostics-btn');
    const diagResults = document.getElementById('diagnostics-results');
    const diagIsp = document.getElementById('diag-isp');
    const diagIp = document.getElementById('diag-ip');
    const diagSpeed = document.getElementById('diag-speed');

    diagBtn.addEventListener('click', async () => {
        diagBtn.disabled = true;
        diagBtn.textContent = 'Running Diagnostics...';
        diagResults.classList.remove('hidden');
        
        diagIsp.textContent = 'Checking ISP...';
        diagIp.textContent = '';
        diagSpeed.textContent = '...';

        try {
            // 1. Fetch ISP Data
            const ipResponse = await fetch('https://ipapi.co/json/');
            const ipData = await ipResponse.json();
            
            if (ipData.org) {
                diagIsp.textContent = ipData.org;
                diagIp.textContent = `IP: ${ipData.ip} (${ipData.city})`;
            } else {
                diagIsp.textContent = 'Unknown ISP';
            }

            // 2. Run Speed Test
            diagSpeed.textContent = 'Testing...';
            
            // Generate a cache-busting URL
            const speedTestUrl = `/api/speedtest?t=${new Date().getTime()}`;
            
            const startTime = performance.now();
            const speedResponse = await fetch(speedTestUrl);
            const blob = await speedResponse.blob();
            const endTime = performance.now();
            
            // Calculate speed
            const durationInSeconds = (endTime - startTime) / 1000;
            // Blob size is in bytes. Convert to bits (* 8) and then Megabits (/ 1,000,000)
            const loadedBits = blob.size * 8;
            const bps = loadedBits / durationInSeconds;
            const mbps = bps / 1000000;
            
            diagSpeed.textContent = mbps.toFixed(1);

        } catch (error) {
            console.error('Diagnostics Error:', error);
            diagIsp.textContent = 'Error';
            diagSpeed.textContent = 'Error';
        } finally {
            diagBtn.disabled = false;
            diagBtn.textContent = 'Run Speed & ISP Test';
        }
    });

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const postcode = input.value.trim();
        if (!postcode) return;

        // Get filter values
        const networkType = document.querySelector('input[name="networkType"]:checked').value;
        const environment = document.querySelector('input[name="environment"]:checked').value;

        // Reset UI state
        errorMessage.classList.add('hidden');
        resultsSection.classList.add('hidden');
        searchBtn.disabled = true;
        searchBtn.textContent = 'Checking...';
        networksGrid.innerHTML = '';

        try {
            // Build URL with new parameters
            const params = new URLSearchParams({
                postcode: postcode,
                networkType: networkType,
                environment: environment
            });
            
            const response = await fetch(`/api/coverage?${params.toString()}`);
            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.error || 'Failed to fetch data');
            }

            renderResults(data);

        } catch (error) {
            errorMessage.textContent = error.message;
            errorMessage.classList.remove('hidden');
        } finally {
            searchBtn.disabled = false;
            searchBtn.textContent = 'Check Coverage';
        }
    });

    function renderResults(data) {
        // Location Info
        displayPostcode.textContent = data.location.postcode;
        displayRegion.textContent = [data.location.parish, data.location.region].filter(Boolean).join(', ');
        
        // Active Filters Display
        displayNetworkType.textContent = data.params.networkType;
        // Capitalize first letter of environment
        displayEnvironment.textContent = data.params.environment.charAt(0).toUpperCase() + data.params.environment.slice(1);

        // Winner
        winnerName.textContent = data.bestNetwork;

        // Networks Grid
        data.coverage.forEach(network => {
            const card = document.createElement('div');
            card.className = 'network-card';
            
            const signalClass = network.signalLevel.toLowerCase();
            const scoreClass = `score-${network.score}`;

            // Inject SVG icon directly via innerHTML
            card.innerHTML = `
                <div class="network-header">
                    <div class="network-icon">${network.icon}</div>
                    <span class="network-name">${network.name}</span>
                </div>
                <div class="signal-indicator">
                    <div class="signal-text ${signalClass}">${network.signalLevel}</div>
                    <div class="signal-bars ${scoreClass}">
                        <div class="bar"></div>
                        <div class="bar"></div>
                        <div class="bar"></div>
                        <div class="bar"></div>
                    </div>
                </div>
            `;
            
            networksGrid.appendChild(card);
        });

        // Show results with animation
        resultsSection.classList.remove('hidden');
    }
});
