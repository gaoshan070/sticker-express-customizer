import { json } from "@remix-run/node";
import type { LoaderFunctionArgs, ActionFunctionArgs } from "@remix-run/node";

export const loader = async ({
    request,
}: LoaderFunctionArgs) => {
    // handle "GET" request    
    return json({name:"test", email:"test@gmail.com"}, 200);
};

export const action = async ({
    request,
  }: ActionFunctionArgs) => {
    switch (request.method) {
      case "POST": {
        /* handle "POST" */
      }
      case "PUT": {
        /* handle "PUT" */
      }
      case "PATCH": {
        /* handle "PATCH" */
      }
      case "DELETE": {
        /* handle "DELETE" */
      }
    }
};
