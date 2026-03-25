import createError from "http-errors"
import express from "express"
import cookieParser from "cookie-parser"
import logger from "morgan"
import dotenv from "dotenv";

dotenv.config()

import indexRouter from "./routes/index"
import predictRouter from "./routes/predict"
import {ZodError} from "zod";

const app = express();

app.use(logger('dev'));
app.use(express.json());
app.use(express.urlencoded({extended: false}));
app.use(cookieParser());

app.use('/', indexRouter);
app.use('/predict', predictRouter);

// catch 404 and forward to error handler
app.use(function (
    req: express.Request,
    res: express.Response,
    next: express.NextFunction
) {
    next(createError(404));
});

// error handler
app.use(function (
    err: unknown,
    req: express.Request,
    res: express.Response,
    _: express.NextFunction
) {
    // Handle Zod validation errors separately
    if (err instanceof ZodError) {
        res.locals.message = "Invalid request data";
        res.locals.error = err.issues;

        return res.status(400).json({
            message: res.locals.message,
            error: res.locals.error
        });
    }

    if (err instanceof Error) {
        res.locals.message = err.message;
    } else {
        res.locals.message = "An unknown error occurred";
    }

    res.locals.error = req.app.get('env') === 'development' ? err : {};
    // render the error page

    // @ts-ignore
    res.status(err.status ?? 500);

    res.json({
        message: res.locals.message,
        error: res.locals.error
    })
});

// Start the server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

export default app;