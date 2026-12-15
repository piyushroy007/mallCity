import { DOCUMENT } from '@angular/common';
import { Inject, Injectable } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import {
  BreadcrumbItemDTO,
  buildBreadcrumbJsonLd,
  normalizeOrigin,
  toAbsoluteUrl,
} from '@mallcity/shared';

export interface PageSeoConfig {
  title: string;
  description: string;
  canonicalPath: string;
  robots?: string;
  ogType?: 'website' | 'place';
  breadcrumbs?: ReadonlyArray<BreadcrumbItemDTO>;
  jsonLdBlocks?: ReadonlyArray<Record<string, unknown>>;
}

@Injectable({
  providedIn: 'root',
})
export class SeoService {
  constructor(
    private titleService: Title,
    private metaService: Meta,
    @Inject(DOCUMENT) private doc: Document,
  ) {}

  getOrigin(): string {
    if (this.doc.location?.origin) {
      return normalizeOrigin(this.doc.location.origin);
    }
    return 'https://mallcity.example';
  }

  updatePageSeo(config: PageSeoConfig): void {
    const origin = this.getOrigin();
    const canonicalUrl = toAbsoluteUrl(origin, config.canonicalPath || '/');
    const robots = config.robots || 'index, follow';

    this.titleService.setTitle(config.title);
    this.metaService.updateTag({ name: 'description', content: config.description });
    this.metaService.updateTag({ name: 'robots', content: robots });

    this.metaService.updateTag({ property: 'og:site_name', content: 'MallCity' });
    this.metaService.updateTag({ property: 'og:type', content: config.ogType || 'website' });
    this.metaService.updateTag({ property: 'og:title', content: config.title });
    this.metaService.updateTag({ property: 'og:description', content: config.description });
    this.metaService.updateTag({ property: 'og:url', content: canonicalUrl });

    this.metaService.updateTag({ name: 'twitter:card', content: 'summary' });
    this.metaService.updateTag({ name: 'twitter:title', content: config.title });
    this.metaService.updateTag({ name: 'twitter:description', content: config.description });

    this.upsertCanonicalLink(canonicalUrl);
    this.replaceJsonLdScripts(origin, config.breadcrumbs ?? [], config.jsonLdBlocks ?? []);
  }

  setNoIndex(title: string, path: string, description = 'MallCity page excluded from indexing.'): void {
    this.updatePageSeo({
      title,
      description,
      canonicalPath: path,
      robots: 'noindex, nofollow',
      breadcrumbs: [],
      jsonLdBlocks: [],
    });
  }

  private upsertCanonicalLink(canonicalUrl: string): void {
    const head = this.doc.head;
    if (!head) return;

    const existingLinks = Array.from(head.querySelectorAll('link[rel="canonical"]'));
    let linkEl = existingLinks[0] as HTMLLinkElement | undefined;
    for (let i = 1; i < existingLinks.length; i += 1) {
      existingLinks[i].remove();
    }
    if (!linkEl) {
      linkEl = this.doc.createElement('link');
      linkEl.setAttribute('rel', 'canonical');
      head.appendChild(linkEl);
    }
    linkEl.setAttribute('href', canonicalUrl);
  }

  private replaceJsonLdScripts(
    origin: string,
    breadcrumbs: ReadonlyArray<BreadcrumbItemDTO>,
    blocks: ReadonlyArray<Record<string, unknown>>,
  ): void {
    const head = this.doc.head;
    if (!head) return;

    const oldScripts = Array.from(head.querySelectorAll('script[type="application/ld+json"][data-mc-seo="true"]'));
    for (const el of oldScripts) {
      el.remove();
    }

    const payloads: Array<Record<string, unknown>> = [];
    if (breadcrumbs.length > 0) {
      payloads.push(buildBreadcrumbJsonLd(origin, breadcrumbs));
    }
    for (const block of blocks) {
      payloads.push(block);
    }

    for (const payload of payloads) {
      const script = this.doc.createElement('script');
      script.setAttribute('type', 'application/ld+json');
      script.setAttribute('data-mc-seo', 'true');
      script.text = JSON.stringify(payload).replace(/</g, '\\u003c');
      head.appendChild(script);
    }
  }
}
