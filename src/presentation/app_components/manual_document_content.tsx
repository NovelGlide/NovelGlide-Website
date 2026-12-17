'use client';

import {httpRepository} from "@/domain/http_repository";
import { ManualUrlBuilder } from "@/i18n/manual_url_builder";
import ErrorComponent from "@/presentation/app_components/error_component";
import LoadingComponent from "@/presentation/app_components/loading_component";
import MarkdownViewer from "@/presentation/markdown_viewer/markdown_viewer";
import { useLocale } from "next-intl";
import { useEffect, useState } from "react";

const manualUrlBuilder = new ManualUrlBuilder();

// A document the app shares with this site (privacy policy, terms of use),
// fetched from the CDN in the page's locale. `folder` is its folder there.
export default function ManualDocumentContent({folder}: {folder: string}) {
  const locale = useLocale();
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const url = manualUrlBuilder.getManualUrl(folder, locale);

  useEffect(() => {
    setLoading(true);
    setError(null);

    httpRepository.fetchMarkdownAsync(url)
        .then((data) => setContent(data))
        .catch((err) => setError(err.message))
        .finally(() => setLoading(false));
  }, [url]);

  if (loading) {
    return (<LoadingComponent />);
  }

  if (error) {
    return (<ErrorComponent />);
  }

  return (<MarkdownViewer content={content} />);
}
