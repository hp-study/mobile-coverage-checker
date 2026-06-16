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
