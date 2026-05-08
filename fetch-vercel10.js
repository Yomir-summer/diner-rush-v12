import https from 'https';
https.get('https://diner-rush-games.vercel.app/UI/primary-btn-texture.png', (res) => {
  console.log(res.statusCode);
});
