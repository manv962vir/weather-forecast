require('dotenv').config();
console.log("API KEY STATUS:", {
  exists: !!process.env.OPENWEATHER_API_KEY,
  length: process.env.OPENWEATHER_API_KEY?.length
});
const express = require('express');
const path = require('path');
const weatherRoutes = require('./routes/weather');

const app = express();
const PORT = process.env.PORT || 5000;

app.disable('x-powered-by');
app.use(express.json());
app.get('/health', (req, res) => res.json({
  status: 'ok',
  message: 'SkyCast Node.js backend is running',
  api_key_configured: Boolean(process.env.OPENWEATHER_API_KEY)
}));
app.use('/api/weather', weatherRoutes);

// In production, Express serves the built React application.
const clientDist = path.join(__dirname, '..', 'client', 'dist');
app.use(express.static(clientDist));
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/')) return next();
  res.sendFile(path.join(clientDist, 'index.html'), error => {
    if (error) next();
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`SkyCast server listening on port ${PORT}`);
});
