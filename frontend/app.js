document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('search-form');
    const input = document.getElementById('postcode-input');
    const searchBtn = document.getElementById('search-btn');
    const errorMessage = document.getElementById('error-message');
    const resultsSection = document.getElementById('results-section');
    
    const displayPostcode = document.getElementById('display-postcode');
    const displayRegion = document.getElementById('display-region');
    const winnerName = document.getElementById('winner-name');
    const networksGrid = document.getElementById('networks-grid');

    form.addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const postcode = input.value.trim();
        if (!postcode) return;

        // Reset UI state
        errorMessage.classList.add('hidden');
        resultsSection.classList.add('hidden');
        searchBtn.disabled = true;
        searchBtn.textContent = 'Checking...';
        networksGrid.innerHTML = '';

        try {
            // Using relative URL so it works when served by the backend
            const response = await fetch(`/api/coverage?postcode=${encodeURIComponent(postcode)}`);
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

        // Winner
        winnerName.textContent = data.bestNetwork;

        // Networks Grid
        data.coverage.forEach(network => {
            const card = document.createElement('div');
            card.className = 'network-card';
            
            const signalClass = network.signalLevel.toLowerCase();
            const scoreClass = `score-${network.score}`;

            card.innerHTML = `
                <div class="network-header">
                    <span class="network-icon">${network.icon}</span>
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
