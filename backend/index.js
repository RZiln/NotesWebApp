const express = require('express');
const notesRouter = require('./notes');

const app = express();
const port = Number(process.env.PORT ?? 3000);

app.get('/api/health', (req, res) => {
  res.send('Health check successful!');
});

app.use('/api/notes', notesRouter);

const server = app.listen(port, () => {
  console.log(`Server is running on http://localhost:${server.address().port}`);
});
