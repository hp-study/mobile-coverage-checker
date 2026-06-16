const express = require('express');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

// Serve static frontend files
app.use(express.static('frontend'));

// Basic deterministic hash function for generating consistent mock data
function stringToHash(string) {
  let hash = 0;
  for (let i = 0; i < string.length; i++) {
    const char = string.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

const NETWORKS = [
  { name: 'EE', icon: '📶' },
  { name: 'O2', icon: '📶' },
  { name: 'Vodafone', icon: '📶' },
  { name: 'Three', icon: '📶' },
  { name: 'Lebara', icon: '📶' } // Runs on Vodafone
];

const SIGNAL_LEVELS = [
  { level: 'Poor', score: 25 },
  { level: 'Fair', score: 50 },
  { level: 'Good', score: 75 },
  { level: 'Excellent', score: 100 }
];

app.get('/api/coverage', async (req, res) => {
  try {
    const { postcode } = req.query;
    
    if (!postcode) {
      return res.status(400).json({ error: 'Postcode is required' });
    }

    // Call postcodes.io to validate and get location
    const postcodesResponse = await fetch(`https://api.postcodes.io/postcodes/${encodeURIComponent(postcode)}`);
    
    if (!postcodesResponse.ok) {
      if (postcodesResponse.status === 404) {
        return res.status(404).json({ error: 'Invalid postcode' });
      }
      throw new Error('Failed to fetch from postcodes.io');
    }

    const data = await postcodesResponse.json();
    const result = data.result;

    // Simulate coverage data using a deterministic hash based on postcode
    const hash = stringToHash(result.postcode);
    
    let coverage = NETWORKS.map((network, index) => {
      // Use the hash to pick a deterministic signal level for each network
      const levelIndex = (hash + index) % SIGNAL_LEVELS.length;
      let signal = SIGNAL_LEVELS[levelIndex];
      
      // Lebara runs on Vodafone, so make sure they match or are very close
      if (network.name === 'Lebara') {
         const vodafoneIndex = (hash + 2) % SIGNAL_LEVELS.length; // Vodafone is index 2
         signal = SIGNAL_LEVELS[vodafoneIndex];
      }

      return {
        name: network.name,
        icon: network.icon,
        signalLevel: signal.level,
        score: signal.score
      };
    });

    // Find the best network
    const bestNetwork = coverage.reduce((prev, current) => {
      return (prev.score > current.score) ? prev : current;
    });

    res.json({
      location: {
        postcode: result.postcode,
        region: result.region,
        parish: result.parish,
        longitude: result.longitude,
        latitude: result.latitude
      },
      coverage: coverage,
      bestNetwork: bestNetwork.name
    });

  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
