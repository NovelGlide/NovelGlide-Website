import {MarkdownFetchError} from "@/domain/markdown_fetch_error";

export default class HttpRepositoryData {
    async fetchMarkdownAsync(url: string) {
        const response = await fetch(url);

        if (!response.ok) {
            throw new MarkdownFetchError(url, response.statusText);
        }

        return await response.text();
    }
}