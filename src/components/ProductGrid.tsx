import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Search, SlidersHorizontal, X } from 'lucide-react';
import { useProductImageUrls } from '../lib/storage';
import { Category, Product } from '../types';
import { ProductImageSkeleton, SafeImage } from './SafeImage';

export type SortOption = 'featured' | 'price-asc' | 'price-desc';

const ITEMS_PER_PAGE = 10;

interface ProductGridProps {
  products: Product[];
  categories: Category[];
  activeCategory: string;
  onCategoryChange: (categoryId: string) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  sortBy: SortOption;
  onSortChange: (sort: SortOption) => void;
  onSelectProduct: (product: Product) => void;
  onResetFilters: () => void;
}

function getPriceDisplay(product: Product) {
  const prices = product.variants.map((v) => v.price);
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const firstOriginal = product.variants[0]?.originalPrice;

  if (min === max || product.variants.length === 1 || firstOriginal) {
    return {
      rangeText: min === max ? `$${min.toFixed(0)}` : `$${min.toFixed(0)} – $${max.toFixed(0)}`,
      saleOriginal: firstOriginal ? `$${firstOriginal.toFixed(0)}` : null,
      saleCurrent: firstOriginal ? `$${product.variants[0].price.toFixed(0)}` : null,
    };
  }
  return {
    rangeText: `$${min.toFixed(0)} – $${max.toFixed(0)}`,
    saleOriginal: null,
    saleCurrent: null,
  };
}

/**
 * Computes compact page tokens (`1 ... 3 4 5 ... N`) for large catalogs
 * while listing every page directly when totalPages <= 7.
 */
function buildPageNumbers(currentPage: number, totalPages: number): Array<number | 'ellipsis-left' | 'ellipsis-right'> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, idx) => idx + 1);
  }

  const pages: Array<number | 'ellipsis-left' | 'ellipsis-right'> = [1];
  const windowStart = Math.max(2, currentPage - 1);
  const windowEnd = Math.min(totalPages - 1, currentPage + 1);

  if (windowStart > 2) {
    pages.push('ellipsis-left');
  }

  for (let p = windowStart; p <= windowEnd; p += 1) {
    pages.push(p);
  }

  if (windowEnd < totalPages - 1) {
    pages.push('ellipsis-right');
  }

  pages.push(totalPages);
  return pages;
}

/**
 * Main Store Catalog displaying 5 cards per row on desktop and 2 on mobile,
 * paired with live category tabs, search input, price sorting, and numbered pagination.
 */
export function ProductGrid({
  products,
  categories,
  activeCategory,
  onCategoryChange,
  searchQuery,
  onSearchChange,
  sortBy,
  onSortChange,
  onSelectProduct,
  onResetFilters,
}: ProductGridProps) {
  const [currentPage, setCurrentPage] = useState<number>(1);
  const sectionRef = useRef<HTMLElement>(null);

  // Reset back to page 1 whenever category, search query, or sort option changes
  useEffect(() => {
    setCurrentPage(1);
  }, [activeCategory, searchQuery, sortBy]);

  const totalPages = Math.max(1, Math.ceil(products.length / ITEMS_PER_PAGE));
  const safePage = Math.min(currentPage, totalPages);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const startIndex = (safePage - 1) * ITEMS_PER_PAGE;
  const paginatedProducts = useMemo(
    () => products.slice(startIndex, startIndex + ITEMS_PER_PAGE),
    [products, startIndex]
  );

  const pageNumbers = useMemo(
    () => buildPageNumbers(safePage, totalPages),
    [safePage, totalPages]
  );

  const productImagePaths = useMemo(
    () => paginatedProducts.map((product) => product.image).filter(Boolean),
    [paginatedProducts]
  );
  const { urls: storageImageUrls, isLoading: isImagesLoading } =
    useProductImageUrls(productImagePaths);
  const hasFilters = activeCategory !== 'all' || searchQuery.trim().length > 0;

  const handlePageChange = (nextPage: number) => {
    const clamped = Math.max(1, Math.min(totalPages, nextPage));
    if (clamped === safePage) return;
    setCurrentPage(clamped);
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const rangeStart = products.length === 0 ? 0 : startIndex + 1;
  const rangeEnd = Math.min(startIndex + paginatedProducts.length, products.length);

  return (
    <section
      id="store"
      ref={sectionRef}
      className="py-16 lg:py-20 bg-[#050B14] border-b border-white/10 scroll-mt-20"
    >
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Sort */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#1E90FF]">
              Laboratory Catalog
            </p>
            <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-white">
              Research Peptides &amp; Solutions
            </h2>
            <p className="mt-2 text-sm text-slate-300" aria-live="polite">
              {totalPages > 1 ? (
                <>
                  Showing{' '}
                  <span className="text-white font-mono tabular-nums font-medium">
                    {rangeStart}–{rangeEnd}
                  </span>{' '}
                  of{' '}
                  <span className="text-white font-mono tabular-nums font-medium">
                    {products.length}
                  </span>{' '}
                  formulations (Page {safePage} of {totalPages}) ready for batch dispatch.
                </>
              ) : (
                <>
                  Showing{' '}
                  <span className="text-white font-mono tabular-nums font-medium">
                    {products.length}
                  </span>{' '}
                  available {products.length === 1 ? 'formulation' : 'formulations'} ready for batch dispatch.
                </>
              )}
            </p>
          </div>

          {/* Search & Sort Controls */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 sm:flex-initial">
              <label htmlFor="store-search" className="sr-only">
                Filter store products
              </label>
              <Search
                className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="store-search"
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search by name or SKU..."
                className="w-full sm:w-56 min-h-[44px] pl-9 pr-3 py-2 text-base sm:text-xs bg-[#0A1220] text-white placeholder:text-slate-400 rounded-lg border border-white/15 focus:outline-none focus:border-[#1E90FF] transition-colors"
              />
            </div>

            <div className="flex items-center gap-2 bg-[#0A1220] border border-white/15 rounded-lg px-3 min-h-[44px]">
              <SlidersHorizontal className="h-3.5 w-3.5 text-slate-300" aria-hidden="true" />
              <label htmlFor="sort-select" className="sr-only">
                Sort products
              </label>
              <select
                id="sort-select"
                value={sortBy}
                onChange={(e) => onSortChange(e.target.value as SortOption)}
                className="min-h-[44px] bg-transparent text-base sm:text-xs font-medium text-slate-200 focus:outline-none cursor-pointer py-2"
              >
                <option value="featured" className="bg-[#0A1220] text-white">
                  Sort: Featured
                </option>
                <option value="price-asc" className="bg-[#0A1220] text-white">
                  Price: Low to High
                </option>
                <option value="price-desc" className="bg-[#0A1220] text-white">
                  Price: High to Low
                </option>
              </select>
            </div>
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div
          role="group"
          aria-label="Filter products by category"
          className="flex items-center gap-2 overflow-x-auto pb-3 mb-8 border-b border-white/10"
        >
          <button
            type="button"
            aria-pressed={activeCategory === 'all'}
            onClick={() => onCategoryChange('all')}
            className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              activeCategory === 'all'
                ? 'bg-[#1673D6] text-white'
                : 'bg-[#0A1220] text-slate-200 border border-white/10 hover:text-white hover:border-white/25'
            }`}
          >
            All Products
          </button>

          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              aria-pressed={activeCategory === cat.id}
              onClick={() => onCategoryChange(cat.id)}
              className={`min-h-[44px] px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeCategory === cat.id
                  ? 'bg-[#1673D6] text-white'
                  : 'bg-[#0A1220] text-slate-200 border border-white/10 hover:text-white hover:border-white/25'
              }`}
            >
              {cat.name}
            </button>
          ))}

          {hasFilters && (
            <button
              type="button"
              onClick={onResetFilters}
              className="ml-auto inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-lg text-xs font-medium text-slate-200 hover:text-white bg-white/5 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Filters
            </button>
          )}
        </div>

        {/* Product Grid: 5 per row on desktop (lg:grid-cols-5), 2 on mobile (grid-cols-2) */}
        {products.length === 0 ? (
          <div className="bg-[#0A1220] border border-white/10 rounded-xl p-12 text-center">
            <h3 className="font-serif text-xl font-bold text-white">
              No matching formulations found
            </h3>
            <p className="mt-2 text-sm text-slate-400 max-w-md mx-auto">
              No products matched your current search term or category selection. Reset filters to
              browse all lab-verified items.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-6 min-h-[44px] px-5 py-2.5 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs sm:text-sm font-semibold transition-colors"
            >
              Reset All Filters
            </button>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-5">
              {paginatedProducts.map((product) => {
                const priceInfo = getPriceDisplay(product);
                const skeletonTone = product.imageBg === 'dark' ? 'dark' : 'light';
                const frameBg = skeletonTone === 'dark' ? 'bg-[#080C12]' : 'bg-white';
                const productImageSrc = storageImageUrls[product.image];
                const isResolvingImage =
                  productImageSrc === undefined || (isImagesLoading && !productImageSrc);

                return (
                  <article
                    key={product.id}
                    className="group bg-[#0A1220] border border-white/10 rounded-xl overflow-hidden shadow-lg shadow-black/25 hover:border-[#1E90FF]/45 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between"
                  >
                    <div>
                      {/* Image */}
                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        aria-busy={isResolvingImage}
                        className={`block w-full aspect-[4/3] overflow-hidden p-2.5 ${frameBg} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1E90FF]`}
                        aria-label={`Inspect ${product.name}`}
                      >
                        {isResolvingImage ? (
                          <ProductImageSkeleton tone={skeletonTone} />
                        ) : (
                          <SafeImage
                            src={productImageSrc}
                            alt={product.name}
                            fallbackTitle={product.name}
                            showSkeleton
                            skeletonTone={skeletonTone}
                            className="w-full h-full object-contain transition-transform duration-300 group-hover:scale-105"
                          />
                        )}
                      </button>

                      {/* Category + Title */}
                      <div className="p-3.5 sm:p-4 pb-0">
                        <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#1E90FF] truncate">
                          {product.categoryName}
                        </span>
                        <h3 className="mt-1.5 font-serif text-sm sm:text-[15px] font-bold text-white leading-snug line-clamp-2 min-h-[2.6em]">
                          <button
                            type="button"
                            onClick={() => onSelectProduct(product)}
                            className="text-left hover:text-[#1E90FF] transition-colors rounded"
                          >
                            {product.name}
                          </button>
                        </h3>
                      </div>
                    </div>

                    {/* Price Range + Select Options CTA */}
                    <div className="p-3.5 sm:p-4 pt-3 flex flex-col gap-2.5">
                      {priceInfo.saleOriginal ? (
                        <p className="text-sm font-mono font-medium tabular-nums flex items-center gap-2">
                          <span className="text-slate-400 line-through">{priceInfo.saleOriginal}</span>
                          <span className="text-white font-semibold">{priceInfo.saleCurrent}</span>
                        </p>
                      ) : (
                        <p className="text-sm font-mono font-medium text-slate-200 tabular-nums">
                          {priceInfo.rangeText}
                        </p>
                      )}

                      <button
                        type="button"
                        onClick={() => onSelectProduct(product)}
                        className="w-full min-h-[44px] py-2.5 px-2.5 rounded-lg bg-[#1673D6] hover:bg-[#1E90FF] text-white text-xs font-semibold transition-colors text-center"
                      >
                        Select Options
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Numbered Product Pagination (hidden when only 1 page) */}
            {totalPages > 1 && (
              <nav
                aria-label="Product catalog pagination"
                className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4"
              >
                <p className="text-xs text-slate-400 font-mono tabular-nums">
                  Page <span className="text-white font-semibold">{safePage}</span> of{' '}
                  <span className="text-white font-semibold">{totalPages}</span>
                </p>

                <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                  <button
                    type="button"
                    onClick={() => handlePageChange(safePage - 1)}
                    disabled={safePage <= 1}
                    aria-label="Go to previous product page"
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0A1220] border border-white/15 hover:border-[#1E90FF]/60 hover:text-white disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ChevronLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Previous</span>
                  </button>

                  {pageNumbers.map((token) => {
                    if (typeof token !== 'number') {
                      return (
                        <span
                          key={token}
                          aria-hidden="true"
                          className="min-h-[44px] px-2 inline-flex items-center justify-center text-xs font-mono text-slate-500 select-none"
                        >
                          …
                        </span>
                      );
                    }

                    const isActive = token === safePage;
                    return (
                      <button
                        key={token}
                        type="button"
                        onClick={() => handlePageChange(token)}
                        aria-label={`Page ${token}`}
                        aria-current={isActive ? 'page' : undefined}
                        className={`min-h-[44px] min-w-[44px] px-3 py-2 rounded-lg text-xs font-mono font-semibold tabular-nums transition-colors border ${
                          isActive
                            ? 'bg-[#1673D6] border-[#1E90FF] text-white shadow-lg shadow-[#1E90FF]/25'
                            : 'bg-[#0A1220] border-white/15 text-slate-200 hover:text-white hover:border-[#1E90FF]/60'
                        }`}
                      >
                        {token}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => handlePageChange(safePage + 1)}
                    disabled={safePage >= totalPages}
                    aria-label="Go to next product page"
                    className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#0A1220] border border-white/15 hover:border-[#1E90FF]/60 hover:text-white disabled:opacity-40 disabled:pointer-events-none text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <span>Next</span>
                    <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </button>
                </div>
              </nav>
            )}
          </>
        )}
      </div>
    </section>
  );
}
