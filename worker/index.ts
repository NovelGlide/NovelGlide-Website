import {WorkerEntrypoint} from "cloudflare:workers";
import localeMiddleware from "../src/middleware.ts";
import {type AssetSource, WebsiteRouter} from "./website_router.ts";

interface Env {
  assets: AssetSource;
}

export default class WebsiteWorker extends WorkerEntrypoint<Env> {
  fetch(request: Request): Promise<Response> {
    return new WebsiteRouter(this.env.assets, localeMiddleware).handleAsync(request);
  }
}
