import mongoose from "mongoose";

let connection;

// Reuses one connection across requests. A failed attempt is forgotten, so the
// next request tries again instead of the whole process exiting.
const connectDB = () => {
    connection ??= mongoose
        .connect(process.env.MONGO_URI, { serverSelectionTimeoutMS: 8000 })
        .catch((err) => {
            connection = undefined;
            throw err;
        });
    return connection;
};

export default connectDB;
