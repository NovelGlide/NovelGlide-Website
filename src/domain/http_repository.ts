import HttpRepositoryData from "@/data/http_repository_data";

export default class HttpRepository {
    private readonly data: HttpRepositoryData;

    constructor(data: HttpRepositoryData) {
        this.data = data;
    }

    async fetchMarkdownAsync(url: string) {
        return this.data.fetchMarkdownAsync(url);
    }
}
// The one shared instance the app uses.
export const httpRepository = new HttpRepository(new HttpRepositoryData());
