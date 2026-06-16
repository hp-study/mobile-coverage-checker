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

// Minimalistic but accurate SVG representations of logos
const SVGS = {
  EE: `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="50" fill="#008080"/><circle cx="50" cy="50" r="40" fill="#FFE800"/><text x="50" y="65" font-family="sans-serif" font-weight="900" font-size="40" fill="#008080" text-anchor="middle">EE</text></svg>`,
  O2: `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" rx="20" fill="#0019A5"/><text x="50" y="65" font-family="sans-serif" font-weight="700" font-size="45" fill="#FFFFFF" text-anchor="middle">O2</text></svg>`,
  Vodafone: `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="50" cy="50" r="50" fill="#E60000"/><path d="M50 25C36 25 25 36 25 50C25 64 36 75 50 75C64 75 75 64 75 50C75 40 68 32 58 28C55 27 52 30 52 33V50C52 55 48 60 42 60C37 60 33 55 33 50C33 45 37 40 42 40H50V25Z" fill="#FFFFFF"/></svg>`,
  Three: `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" rx="20" fill="#000000"/><text x="50" y="70" font-family="sans-serif" font-weight="900" font-size="60" fill="#FFFFFF" text-anchor="middle">3</text></svg>`,
  Lebara: `<svg viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="100" height="100" rx="20" fill="#00A0E3"/><text x="50" y="62" font-family="sans-serif" font-weight="800" font-size="28" fill="#FFFFFF" text-anchor="middle">LEBARA</text></svg>`
};

const NETWORKS = [
  { name: 'EE', icon: SVGS.EE },
  { name: 'O2', icon: SVGS.O2 },
  { name: 'Vodafone', icon: SVGS.Vodafone },
  { name: 'Three', icon: SVGS.Three },
  { name: 'Lebara', icon: SVGS.Lebara } // Runs on Vodafone
];

const SIGNAL_LEVELS = [
  { level: 'Poor', score: 25 },
  { level: 'Fair', score: 50 },
  { level: 'Good', score: 75 },
  { level: 'Excellent', score: 100 }
];

app.get('/api/coverage', async (req, res) => {
  try {
    const { postcode, networkType = '4G', environment = 'outdoor' } = req.query;
    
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
      // Base calculation
      let rawScoreIndex = (hash + index * 3) % 4; // 0 to 3
      
      // Modifiers based on requested options
      // 5G is harder to get than 4G, 3G is easier
      if (networkType === '5G') rawScoreIndex -= 1;
      if (networkType === '3G') rawScoreIndex += 1;
      
      // Indoor signals are generally weaker than outdoor
      if (environment === 'indoor') rawScoreIndex -= 1;

      // Clamp score to valid bounds
      rawScoreIndex = Math.max(0, Math.min(3, rawScoreIndex));

      let signal = SIGNAL_LEVELS[rawScoreIndex];
      
      // Lebara runs on Vodafone, so make sure they match
      if (network.name === 'Lebara') {
         // Re-calculate rawScoreIndex using Vodafone's index (2)
         let vodafoneScoreIndex = (hash + 2 * 3) % 4;
         if (networkType === '5G') vodafoneScoreIndex -= 1;
         if (networkType === '3G') vodafoneScoreIndex += 1;
         if (environment === 'indoor') vodafoneScoreIndex -= 1;
         vodafoneScoreIndex = Math.max(0, Math.min(3, vodafoneScoreIndex));
         
         signal = SIGNAL_LEVELS[vodafoneScoreIndex];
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
      params: {
        networkType,
        environment
      },
      coverage: coverage,
      bestNetwork: bestNetwork.name
    });

  } catch (error) {
    console.error('API Error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.get('/api/speedtest', (req, res) => {
  // Generate a 5MB payload of random string data
  // 5 * 1024 * 1024 bytes
  const payloadSize = 5 * 1024 * 1024;
  const buffer = Buffer.alloc(payloadSize, '0');
  
  // Set headers so the browser doesn't cache it
  res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Content-Type', 'application/octet-stream');
  
  res.send(buffer);
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
