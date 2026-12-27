import axios from 'axios';
import store from '../store';
import { LOGOUT } from '../actions/types';

const api = axios.create({
    baseURL:
        process.env.REACT_APP_API_URL ||
        (process.env.NODE_ENV === "production"
            ? "https://code-bridge-nine.vercel.app/api"
            : "http://localhost:5000/api"),
    headers: {
        "Content-Type": "application/json",
    },
});
/**
 intercept any error responses from the api
 and check if the token is no longer valid.
 ie. Token has expired or user is no longer
 authenticated.
 logout the user if the token has expired
**/

api.interceptors.response.use(
	(res) => res,
	(err) => {
		// No response means the API could not be reached. Give callers the same
		// shape as an API error, so they can show it.
		if (!err.response) {
			err.response = {
				status: 0,
				statusText: 'Network Error',
				data: { errors: [{ msg: 'Cannot reach the server, please try again' }] },
			};
		}
		if (err.response.status === 401) {
			store.dispatch({ type: LOGOUT });
		}
		return Promise.reject(err);
	}
);

export default api;
