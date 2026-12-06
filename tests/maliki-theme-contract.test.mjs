import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const arabicPattern = /[\u0600-\u06ff]/u;

test('the collection section exposes Image ratio alongside Card size', async () => {
  const source = await readFile(path.join(root, 'sections/main-collection.liquid'), 'utf8');
  const { settings } = JSON.parse(source.split('{% schema %}')[1].split('{% endschema %}')[0]);
  const sizeIndex = settings.findIndex(({ id }) => id === 'product_card_size');
  const ratioSetting = settings[sizeIndex + 1];
  assert.equal(ratioSetting.id, 'collection_image_ratio');
  assert.equal(ratioSetting.default, 'inherit');
  assert.equal(ratioSetting.visible_if, undefined);
  assert.deepEqual(ratioSetting.options.map(({ value }) => value), [
    'inherit', 'adapt', 'portrait', 'square', 'landscape', 'full-screen',
  ]);
});

test('image sections and card media offer Portrait and Full screen layouts in the editor', async () => {
  const files = [
    ...['hero', 'categories', 'products', 'promo-grid', 'brand-story', 'social-gallery',
      'newsletter', 'about-story', 'moments', 'showroom'].map((name) => `sections/maliki-${name}.liquid`),
    'blocks/_product-card-gallery.liquid',
    'blocks/_collection-card-image.liquid',
    'blocks/_collection-image.liquid',
    'blocks/image.liquid',
    'blocks/_featured-product-gallery.liquid',
    'blocks/_featured-blog-posts-image.liquid',
    'blocks/_blog-post-featured-image.liquid',
  ];

  for (const file of files) {
    const source = await readFile(path.join(root, file), 'utf8');
    const schema = JSON.parse(source.split('{% schema %}')[1].split('{% endschema %}')[0]);
    const options = schema.settings.find((setting) => setting.id === 'image_ratio')?.options ?? [];
    assert.ok(options.some(({ value }) => value === 'portrait'), `Portrait missing in ${file}`);
    assert.ok(options.some(({ value }) => value === 'full-screen'), `Full screen missing in ${file}`);
  }
});

test('the product media gallery and slideshow expose a full screen choice', async () => {
  for (const [file, settingId] of [
    ['blocks/_product-media-gallery.liquid', 'aspect_ratio'],
    ['blocks/_featured-product-information-carousel.liquid', 'aspect_ratio'],
    ['blocks/_image.liquid', 'ratio'],
    ['sections/slideshow.liquid', 'slide_height'],
  ]) {
    const source = await readFile(path.join(root, file), 'utf8');
    const schema = JSON.parse(source.split('{% schema %}')[1].split('{% endschema %}')[0]);
    const options = schema.settings.find((setting) => setting.id === settingId)?.options ?? [];
    assert.ok(options.some(({ value }) => value === 'full-screen'), `Full screen missing in ${file}`);
  }
});

async function malikiSectionFiles() {
  const entries = await readdir(path.join(root, 'sections'));
  return entries.filter((name) => name.startsWith('maliki-') && name.endsWith('.liquid'));
}

async function readShopifyJson(relativePath) {
  const source = await readFile(path.join(root, relativePath), 'utf8');
  return JSON.parse(source.replace(/^\/\*[\s\S]*?\*\/\s*/, ''));
}

test('the header group stays pinned to the top while the page scrolls', async () => {
  const css = await readFile(path.join(root, 'assets', 'maliki.css'), 'utf8');
  assert.match(css, /#header-group\s*\{[^}]*position:\s*sticky;[^}]*top:\s*0;/s);
});

test('the mobile product layout does not depend on CSS subgrid support', async () => {
  const source = await readFile(path.join(root, 'snippets', 'product-information-content.liquid'), 'utf8');
  const mobileStyles = source.match(/\/\* Mobile styles \*\/[\s\S]*?@media screen and \(min-width: 750px\)/)?.[0] ?? '';

  assert.match(
    mobileStyles,
    /\.product-information__grid\s*\{[^}]*grid-template-columns:\s*var\(--full-page-grid-with-margins\);/s,
  );
  assert.match(mobileStyles, /\.product-information__media\s*\{[^}]*grid-column:\s*1\s*\/\s*-1;/s);
  assert.match(mobileStyles, /\.product-details\s*\{[^}]*grid-column:\s*2\s*\/\s*3;/s);
});

test('the original Maliki logo is the header and footer fallback', async () => {
  for (const section of ['maliki-header.liquid', 'maliki-footer.liquid']) {
    const source = await readFile(path.join(root, 'sections', section), 'utf8');
    assert.match(source, /'maliki-logo\.jpg'\s*\|\s*asset_url/);
    assert.doesNotMatch(source, /mk-brand-mark/);
  }
});

test('mobile resource previews use the section content track instead of a gutter', async () => {
  const css = await readFile(path.join(root, 'assets', 'base.css'), 'utf8');
  const flattenedChildren = String.raw`\s*>\s*:where\(maliki-mobile-preview\)\s*>\s*\*`;

  assert.match(css, new RegExp(String.raw`\.section${flattenedChildren}\s*\{\s*grid-column:\s*2;`));
  assert.match(css, new RegExp(String.raw`\.section--full-width${flattenedChildren}\s*\{\s*grid-column:\s*1\s*\/\s*-1;`));
});

test('desktop header keeps the logo, search, actions, and category navigation in the reference order', async () => {
  const header = await readFile(path.join(root, 'sections', 'maliki-header.liquid'), 'utf8');
  const brand = header.match(/<a class="mk-header__brand"[\s\S]*?<\/a>/)?.[0] ?? '';

  assert.doesNotMatch(brand, /mk-header__tagline/);
  assert.match(brand, /section\.settings\.tagline/);
  assert.ok(header.indexOf('mk-header__brand') < header.indexOf('mk-header__search'));
  assert.ok(header.indexOf('mk-header__search') < header.indexOf('mk-header__actions'));
  assert.ok(header.indexOf('mk-header__actions') < header.indexOf('mk-header__category-nav'));
});

test('the storefront header exposes the reference search and utility navigation layers', async () => {
  const header = await readFile(path.join(root, 'sections', 'maliki-header.liquid'), 'utf8');

  assert.match(header, /class="mk-header__search"/);
  assert.match(header, /name="q"/);
  assert.match(header, /class="mk-header__category-nav"/);
  assert.match(header, /المفضلة/);
  assert.match(header, /تتبّع الطلب/);
});

test('the Maliki header exposes an optional functional Shopify language switcher', async () => {
  const header = await readFile(path.join(root, 'sections', 'maliki-header.liquid'), 'utf8');
  const headerGroup = await readShopifyJson('sections/header-group.json');

  assert.match(header, /section\.settings\.show_language_switcher/);
  assert.match(header, /localization\.available_languages\.size\s*>\s*1/);
  assert.match(header, /form\s+'localization'/);
  assert.match(header, /name="language_code"/);
  assert.match(header, /"id":\s*"show_language_switcher"/);
  assert.equal(headerGroup.sections.maliki_header.settings.show_language_switcher, true);
});

test('desktop composition leaves enough viewport gutter for carousel controls', async () => {
  const css = await readFile(path.join(root, 'assets', 'maliki.css'), 'utf8');
  assert.match(css, /--mk-page:\s*min\(1240px,\s*calc\(100vw\s*-\s*80px\)\)/);
  assert.match(css, /\.mk-header__inner\s*\{[^}]*width:\s*min\(1000px,\s*calc\(100vw\s*-\s*80px\)\)/s);
});

test('Maliki starts with Arabic copy and RTL in each configured section', async () => {
  for (const file of [
    'templates/index.json',
    'templates/page.about-us.json',
    'templates/page.contact.json',
    'sections/header-group.json',
    'sections/footer-group.json',
  ]) {
    const { sections } = await readShopifyJson(file);
    for (const section of Object.values(sections)) {
      assert.equal(section.settings.direction, 'rtl', `${file} → ${section.type}`);
      assert.match(JSON.stringify(section), arabicPattern, `${file} → ${section.type}`);
    }
  }
});

test('Arabic is the default locale for both the storefront and the theme editor', async () => {
  const files = await readdir(path.join(root, 'locales'));
  assert.deepEqual(files.filter((file) => file.endsWith('.default.json')), ['ar.default.json']);
  assert.deepEqual(files.filter((file) => file.endsWith('.default.schema.json')), ['ar.default.schema.json']);
  const arabic = await readShopifyJson('locales/ar.default.json');
  assert.match(arabic.accessibility.cart, arabicPattern);
  for (const file of ['layout/theme.liquid', 'layout/password.liquid']) {
    const source = await readFile(path.join(root, file), 'utf8');
    assert.match(source, /if locale_language == 'ar'/);
    assert.match(source, /assign page_direction = 'rtl'/);
    assert.match(source, /dir="{{ page_direction }}"/);
  }
});

test('every Maliki section exposes both LTR and RTL direction options', async () => {
  const sectionNames = await malikiSectionFiles();
  const missing = [];

  for (const name of sectionNames) {
    const source = await readFile(path.join(root, 'sections', name), 'utf8');
    const hasDirection = /"id"\s*:\s*"direction"/.test(source);
    const hasLtr = /"value"\s*:\s*"ltr"/.test(source);
    const hasRtl = /"value"\s*:\s*"rtl"/.test(source);
    if (!hasDirection || !hasLtr || !hasRtl) missing.push(name);
  }

  assert.deepEqual(missing, []);
});

test('reference pages use the intended Shopify section structure exactly once', async () => {
  const expected = {
    'templates/index.json': [
      'maliki-hero',
      'maliki-icon-strip',
      'maliki-categories',
      'maliki-products',
      'maliki-seasonal-offer',
      'maliki-brand-story',
      'maliki-testimonials',
      'maliki-social-gallery',
      'maliki-newsletter',
    ],
    'templates/page.about-us.json': [
      'maliki-hero',
      'maliki-about-story',
      'maliki-values',
      'maliki-moments',
      'maliki-icon-strip',
    ],
    'templates/page.contact.json': [
      'maliki-hero',
      'maliki-contact-hub',
      'maliki-showroom',
      'maliki-icon-strip',
    ],
  };

  for (const [templatePath, expectedTypes] of Object.entries(expected)) {
    const template = await readShopifyJson(templatePath);
    const orderedSections = template.order.map((id) => template.sections[id]);
    assert.deepEqual(
      orderedSections.map((section) => section.type),
      expectedTypes,
      `${templatePath} should match the reference section sequence`,
    );
    assert.deepEqual(
      orderedSections.filter((section) => section.disabled === true),
      [],
      `${templatePath} should not disable a reference section`,
    );
  }
});

test('the home hero includes two calls to action and trust statistics', async () => {
  const hero = await readFile(path.join(root, 'sections', 'maliki-hero.liquid'), 'utf8');
  const home = await readShopifyJson('templates/index.json');
  const heroConfig = home.sections.hero;

  assert.match(hero, /secondary_button_label/);
  assert.match(hero, /for block in section\.blocks/);
  assert.equal(heroConfig.blocks && Object.keys(heroConfig.blocks).length, 3);
});

test('home fallback catalogue photography is large enough for crisp responsive cards', async () => {
  const names = [
    'maliki-catalog-seating.png',
    'maliki-catalog-tent.png',
    'maliki-catalog-rugs.png',
    'maliki-catalog-storage.png',
    'maliki-catalog-accessories.png',
  ];

  for (const name of names) {
    const source = await readFile(path.join(root, 'assets', name));
    assert.equal(source.toString('ascii', 1, 4), 'PNG', `${name} should be a PNG asset`);
    assert.ok(source.readUInt32BE(16) >= 1200, `${name} should be at least 1200px wide`);
    assert.ok(source.readUInt32BE(20) >= 800, `${name} should be at least 800px high`);
  }
});

test('heritage pattern is used on the three dark feature sections', async () => {
  const css = await readFile(path.join(root, 'assets', 'maliki.css'), 'utf8');
  const pattern = await readFile(path.join(root, 'assets', 'maliki-heritage-pattern.jpg'));

  assert.deepEqual([...pattern.subarray(0, 2)], [0xff, 0xd8]);
  assert.ok(pattern.byteLength < 1024 * 1024, 'pattern asset should stay below 1 MB');
  assert.match(css, /\.mk-values::before\s*\{[^}]*maliki-heritage-pattern\.jpg/s);
  assert.match(css, /\.mk-seasonal__inner\s*\{[^}]*maliki-heritage-pattern\.jpg/s);
  assert.match(css, /\.mk-newsletter\s*\{[^}]*maliki-heritage-pattern\.jpg/s);
});

test('multiline design headings preserve their authored line breaks', async () => {
  const hero = await readFile(path.join(root, 'sections', 'maliki-hero.liquid'), 'utf8');
  const about = await readFile(path.join(root, 'sections', 'maliki-about-story.liquid'), 'utf8');

  assert.match(hero, /section\.settings\.heading\s*\|\s*newline_to_br/);
  assert.match(about, /section\.settings\.story_heading\s*\|\s*newline_to_br/);
});

test('category carousel movement respects LTR and RTL direction', async () => {
  const script = await readFile(path.join(root, 'assets', 'maliki.js'), 'utf8');
  assert.match(script, /getComputedStyle\(this\)\.direction/);
  assert.match(script, /directionFactor/);
});

test('every horizontal card rail uses side controls and hides its native scrollbar', async () => {
  const css = await readFile(path.join(root, 'assets', 'maliki.css'), 'utf8');

  for (const sectionName of ['maliki-products.liquid', 'maliki-testimonials.liquid']) {
    const source = await readFile(path.join(root, 'sections', sectionName), 'utf8');
    assert.match(source, /<maliki-carousel class="mk-carousel/);
    assert.match(source, /data-mk-scroll="-1"/);
    assert.match(source, /data-mk-track/);
    assert.match(source, /data-mk-scroll="1"/);
  }

  assert.match(css, /\.template-index \.mk-product-grid[^}]*scrollbar-width:\s*none/s);
  assert.match(css, /\.template-index \.mk-testimonial-grid[^}]*scrollbar-width:\s*none/s);
  assert.match(css, /\.mk-product-grid::-webkit-scrollbar[^}]*display:\s*none/s);
  assert.match(css, /\.mk-testimonial-grid::-webkit-scrollbar[^}]*display:\s*none/s);
});

test('category-related sections can link directly to Shopify collections', async () => {
  const categories = await readFile(path.join(root, 'sections', 'maliki-categories.liquid'), 'utf8');
  const products = await readFile(path.join(root, 'sections', 'maliki-products.liquid'), 'utf8');

  assert.match(categories, /block\.settings\.collection\.url/);
  assert.match(categories, /"type":\s*"collection",\s*"id":\s*"collection"/);
  assert.match(products, /section\.settings\.collection\.url/);
  assert.match(products, /"type":\s*"collection",\s*"id":\s*"collection"/);
});

test('product and category previews expose a configurable mobile card count', async () => {
  for (const file of [
    'sections/maliki-categories.liquid', 'sections/maliki-products.liquid',
    'sections/collection-list.liquid', 'sections/product-list.liquid',
    'sections/product-recommendations.liquid', 'blocks/product-recommendations.liquid',
  ]) {
    const source = await readFile(path.join(root, file), 'utf8');
    const { settings } = JSON.parse(source.split('{% schema %}')[1].split('{% endschema %}')[0]);
    const count = settings.find(({ id }) => id === 'mobile_card_limit');
    assert.equal(count?.default, 4, file);
    assert.equal(count.min, 2, file);
    assert.equal(count.step, 1, file);
    assert.match(source, /mobile_card_limit/, file);
  }
});

test('catalog and search can expand the mobile preview in place', async () => {
  for (const file of ['sections/main-collection.liquid', 'sections/search-results.liquid']) {
    const source = await readFile(path.join(root, file), 'utf8');
    const { settings } = JSON.parse(source.split('{% schema %}')[1].split('{% endschema %}')[0]);
    assert.equal(settings.find(({ id }) => id === 'mobile_card_limit')?.default, 0, file);
    assert.match(source, /forloop\.index > mobile_card_limit %} mk-mobile-preview-extra/, file);
  }

  const grid = await readFile(path.join(root, 'snippets/product-grid.liquid'), 'utf8');
  assert.match(grid, /<button[^>]*data-mk-catalog-expand[^>]*aria-controls="ProductGrid-{{ section\.id }}"/);
});

test('featured products use the selected collection and fall back to manual cards', async () => {
  const source = await readFile(path.join(root, 'sections/maliki-products.liquid'), 'utf8');
  const schema = JSON.parse(source.split('{% schema %}')[1].split('{% endschema %}')[0]);
  const count = schema.settings.find(({ id }) => id === 'products_to_show');

  assert.equal(count.default, 8);
  assert.match(source, /if selected_collection != blank\s+assign entries = selected_collection\.products\s+assign entry_limit = section\.settings\.products_to_show/);
  assert.match(source, /assign entries = section\.blocks\s+assign entry_limit = section\.blocks\.size/);
  assert.match(source, /assign render_limit = entry_limit \| at_least: mobile_card_limit/);
  assert.match(source, /for entry in entries limit: render_limit/);
  assert.match(source, /forloop\.index > entry_limit %} mk-mobile-preview-only/);
  assert.match(source, /if selected_collection != blank\s+assign card_product = entry\s+else\s+assign card_block = entry/);
  assert.match(source, /assign card_url = card_product\.url/);
});

test('mobile previews can request more cards than the desktop section displays', async () => {
  for (const file of [
    'sections/collection-list.liquid',
    'sections/product-list.liquid',
    'sections/product-recommendations.liquid',
    'blocks/product-recommendations.liquid',
  ]) {
    const source = await readFile(path.join(root, file), 'utf8');
    assert.match(source, /assign render_limit = .* \| at_least: mobile_card_limit/, file);
    assert.match(source, /limit: render_limit/, file);
  }

  const resourceList = await readFile(path.join(root, 'snippets/resource-list.liquid'), 'utf8');
  assert.match(resourceList, /assign list_items_array = list_items_array \| slice: 0, slide_count/);
  assert.match(resourceList, /extra_items: mobile_extra_items/);
});

test('desktop and mobile navigation expose Shopify submenu links', async () => {
  const header = await readFile(path.join(root, 'sections/maliki-header.liquid'), 'utf8');
  assert.match(header, /render 'maliki-menu-item', link: link, group: 'MalikiDesktopMenu'/);
  assert.match(header, /render 'maliki-menu-item', link: link, group: 'MalikiMobileMenu'/);

  const menuItem = await readFile(path.join(root, 'snippets/maliki-menu-item.liquid'), 'utf8');
  assert.match(menuItem, /<details[\s\S]*?<summary>/);
  assert.match(menuItem, /<summary><span>{{ link\.title \| escape }}<\/span><span class="mk-menu-branch__caret" aria-hidden="true"><\/span><\/summary>/);
  assert.match(menuItem, /for child_link in link\.links/);
  assert.match(menuItem, /href="{{ child_link\.url \| escape }}"/);
  assert.match(menuItem, /for grandchild_link in child_link\.links/);
});

test('mobile menu keeps aria state in sync and closes with Escape', async () => {
  const script = await readFile(path.join(root, 'assets', 'maliki.js'), 'utf8');
  assert.match(script, /setAttribute\('aria-expanded'/);
  assert.match(script, /event\.key (?:===|!==) 'Escape'/);
});
