import app from "./app.js";

// Vercel calls the exported app itself. Everywhere else, listen on a port.
if (!process.env.VERCEL) {
    const PORT = process.env.PORT || 5000;
    app.listen(PORT, () => console.log(`Server started on port ${PORT}`));
}

export default app;
