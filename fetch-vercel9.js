import https from 'https';
https.get('https://diner-rush-games.vercel.app/assets/index-WLUk7ySz.js', (res) => {
  let data = '';
  res.on('data', (chunk) => data += chunk);
  res.on('end', () => {
    const matches = data.match(/splat-button group flex items-center gap-4 px-12 py-4 md:px-16[^}]*/g);
    console.log(matches);
  });
});
