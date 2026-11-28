import { useState, useEffect, type Key } from 'react';
import { UtensilsCrossed, ShieldAlert } from 'lucide-react';
import { Dish } from '../types';
import { CATEGORIES, STATIONS } from '../data/initialDishes';
import { getImageUrl } from '../utils/imageUrl';
import { getPieceBadge } from '../utils/pieceBadge';
import { sortAllergens } from './AllergenBadge';

interface PrintableDishSheetProps {
  key?: Key;
  dish: Dish;
  includeRecipe?: boolean;
  isPreview?: boolean;
}

export default function PrintableDishSheet({
  dish,
  includeRecipe = false,
  isPreview = false,
}: PrintableDishSheetProps) {
  const [imgError, setImgError] = useState(false);
  const [triedJpgFallback, setTriedJpgFallback] = useState(false);

  useEffect(() => {
    setImgError(false);
    setTriedJpgFallback(false);
  }, [dish.id, dish.photoUrl]);

  const stationInfo = STATIONS.find((s) => s.id === dish.station);
  const categoryInfo = CATEGORIES.find((c) => c.id === dish.category);
  const pieceBadge = getPieceBadge(dish);
  const sortedAllergens = sortAllergens(dish.allergens || []);

  const notesLower = (dish.chefNotes || '').toLowerCase();
  const isSinGluten =
    notesLower.includes('sin gluten') ||
    dish.platingDescription?.toLowerCase().includes('sin gluten') ||
    dish.finishingTouches?.toLowerCase().includes('sin gluten') ||
    dish.ingredients?.some((i) => i.notes?.toLowerCase().includes('sin gluten'));

  const isPlatoVegano =
    notesLower.includes('plato vegano') || notesLower.includes('100% vegano');
  const isOpcionVegana =
    !isPlatoVegano &&
    !notesLower.includes('no puede ser vegano') &&
    (notesLower.includes('versión vegana') || notesLower.includes('opción vegana'));

  const isNoSinPescado =
    notesLower.includes('no puede ser sin pescado') ||
    notesLower.includes('no pueden ser sin pescado');

  const resolvedSrc = triedJpgFallback
    ? getImageUrl(dish.photoUrl).replace('.webp', '.jpg')
    : getImageUrl(dish.photoUrl);

  // Measure content density so every dish fits strictly on 1 single A4 sheet
  const totalPlatingChars =
    (dish.platingDescription?.length || 0) +
    (dish.finishingTouches?.length || 0) +
    (dish.chefNotes?.length || 0) +
    (dish.platingSteps?.reduce((sum, s) => sum + s.length, 0) || 0);

  const totalRecipeChars = includeRecipe
    ? (dish.ingredients?.reduce((sum, ing) => sum + ing.name.length + 12, 0) || 0) +
      (dish.recipeSteps?.reduce((sum, s) => sum + s.length, 0) || 0)
    : 0;

  const totalChars = totalPlatingChars + totalRecipeChars;
  const isUltraDense = totalChars > 2600 || (includeRecipe && totalChars > 1900);
  const isCompact = !isUltraDense && (totalChars > 1600 || includeRecipe || dish.platingSteps.length > 5);
  const useTwoColSteps = (dish.platingSteps?.length || 0) >= 5;

  const photoHeightClass = isUltraDense
    ? 'h-[48mm]'
    : isCompact
      ? 'h-[58mm]'
      : 'h-[70mm]';

  const bodyTextClass = isUltraDense
    ? 'text-[9.5px] leading-[1.3]'
    : isCompact
      ? 'text-[10.5px] leading-[1.36]'
      : 'text-[12px] leading-[1.45]';

  return (
    <article
      className={`${
        isPreview
          ? 'w-[194mm] min-h-[279mm] max-h-[279mm] overflow-hidden bg-white text-[#1a1a18] p-[4mm] shadow-xl border border-black/15'
          : 'print-a4-sheet bg-white text-[#1a1a18] p-[2mm]'
      } flex flex-col justify-between box-border`}
    >
      <div className="space-y-2.5">
        {/* 1. Compact A4 Header */}
        <header className="flex items-end justify-between gap-4 border-b border-stone-300 pb-2">
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-stone-600">
              {categoryInfo?.label}
              {stationInfo ? ` · ${stationInfo.label}` : ''}
              {pieceBadge ? ` · ${pieceBadge.text}` : ''}
            </div>
            <h1 className="mt-0.5 text-[19px] font-bold leading-tight tracking-tight text-stone-950">
              {dish.name}
            </h1>
          </div>

          <div className="text-right shrink-0">
            <div className="text-[10px] font-semibold text-stone-900">Fichas de Cocina</div>
            <div className="text-[9px] text-stone-500">Ficha de emplatado A4</div>
          </div>
        </header>

        {/* 2. Photo + Quick Kitchen Specs */}
        <div className="grid grid-cols-[1.28fr_1fr] gap-3 items-stretch">
          <div
            className={`${photoHeightClass} w-full overflow-hidden rounded-lg border border-stone-200 bg-[#f6f5f1] p-1 flex items-center justify-center`}
          >
            {!imgError && dish.photoUrl ? (
              <img
                src={resolvedSrc}
                alt={`Emplatado de ${dish.name}`}
                loading="eager"
                referrerPolicy="no-referrer"
                onError={() => {
                  if (!triedJpgFallback && dish.photoUrl.includes('.webp')) {
                    setTriedJpgFallback(true);
                  } else {
                    setImgError(true);
                  }
                }}
                className="h-full w-full object-contain"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-stone-500">
                <UtensilsCrossed className="h-7 w-7 opacity-60" />
                <span className="text-[11px] font-medium">{dish.name}</span>
              </div>
            )}
          </div>

          <div className="rounded-lg border border-stone-200 bg-stone-50/80 p-2.5 flex flex-col justify-between gap-2">
            <dl className="space-y-1.5 text-[10.5px]">
              <div className="flex items-baseline justify-between gap-2 border-b border-stone-200/80 pb-1">
                <dt className="text-stone-500 shrink-0">Vajilla</dt>
                <dd className="font-semibold text-stone-950 text-right">{dish.tableware}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-b border-stone-200/80 pb-1">
                <dt className="text-stone-500 shrink-0">Temperatura</dt>
                <dd className="font-semibold text-stone-950 text-right">{dish.servingTemp}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-2 border-b border-stone-200/80 pb-1">
                <dt className="text-stone-500 shrink-0">Tiempo de pase</dt>
                <dd className="font-mono-code font-semibold text-stone-950 tabular-nums text-right">
                  {dish.prepTimeMinutes} min
                </dd>
              </div>
              {pieceBadge && (
                <div className="flex items-baseline justify-between gap-2 border-b border-stone-200/80 pb-1">
                  <dt className="text-stone-500 shrink-0">Formato</dt>
                  <dd className="font-medium text-stone-900 text-right">{pieceBadge.detailText}</dd>
                </div>
              )}
            </dl>

            <div className="space-y-1">
              {(isPlatoVegano || isOpcionVegana) && (
                <div className="text-[10px] font-semibold text-emerald-800">
                  {isPlatoVegano ? 'Plato 100% Vegano' : 'Opción vegana disponible'}
                </div>
              )}

              <div>
                <div className="text-[9px] font-semibold uppercase tracking-wide text-stone-500">
                  Alérgenos
                </div>
                {sortedAllergens.length > 0 ? (
                  <p className="mt-0.5 text-[10px] font-semibold text-stone-900 leading-snug">
                    {sortedAllergens.join(' · ')}
                  </p>
                ) : (
                  <p className="mt-0.5 text-[10px] font-semibold text-emerald-800">
                    Sin alérgenos declarados
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* 3. Dietary / Cross-contamination Alerts */}
        {(isSinGluten || isNoSinPescado) && (
          <div className="space-y-1">
            {isSinGluten && (
              <div className="rounded-lg border border-amber-300 bg-amber-50/90 px-2.5 py-1.5 text-[9.5px] leading-snug text-amber-950 flex items-start gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong>Opción Sin Gluten (bajo petición):</strong> usar salsa tamari sin gluten y extremar limpieza de tabla, cuchillos y esterilla para evitar contaminación cruzada.
                </span>
              </div>
            )}
            {isNoSinPescado && (
              <div className="rounded-lg border border-blue-300 bg-blue-50/90 px-2.5 py-1.5 text-[9.5px] leading-snug text-blue-950 flex items-start gap-1.5">
                <ShieldAlert className="h-3.5 w-3.5 text-blue-700 shrink-0 mt-0.5" />
                <span>
                  <strong>No puede ser sin pescado:</strong> la masa o base contiene dashi de pescado aunque se omita el katsuobushi superior.
                </span>
              </div>
            )}
          </div>
        )}

        {/* 4. Plating Description & Steps (Core Kitchen Instructions) */}
        <section className="space-y-2 pt-0.5">
          <h2 className="text-[12px] font-bold uppercase tracking-wide text-stone-900 border-b border-stone-200 pb-0.5">
            Montaje y descripción de emplatado
          </h2>

          {dish.platingDescription && (
            <p className={`${bodyTextClass} text-stone-800`}>
              {dish.platingDescription}
            </p>
          )}

          {dish.platingSteps && dish.platingSteps.length > 0 && (
            <ol
              className={
                useTwoColSteps
                  ? `grid grid-cols-2 gap-x-4 gap-y-1 ${bodyTextClass} text-stone-900`
                  : `space-y-1 ${bodyTextClass} text-stone-900`
              }
            >
              {dish.platingSteps.map((step, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="font-mono-code text-[10px] font-bold text-stone-500 tabular-nums shrink-0 pt-[1px]">
                    {idx + 1}.
                  </span>
                  <span className="flex-1">{step}</span>
                </li>
              ))}
            </ol>
          )}

          {dish.finishingTouches && (
            <p className={`${bodyTextClass} text-stone-900 pt-0.5`}>
              <strong className="font-semibold">Toque final: </strong>
              <span className="text-stone-700">{dish.finishingTouches}</span>
            </p>
          )}

          {dish.chefNotes && (
            <div className={`rounded-lg border border-stone-200 bg-stone-50 px-2.5 py-1.5 ${bodyTextClass} text-stone-800`}>
              <strong className="font-semibold text-stone-950">Nota de pase: </strong>
              <span>{dish.chefNotes}</span>
            </div>
          )}
        </section>

        {/* 5. Optional Compact Ingredients & Recipe Steps */}
        {includeRecipe && (
          <section className="pt-2 border-t border-stone-300 grid grid-cols-[0.88fr_1.12fr] gap-3">
            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-wide text-stone-900 mb-1">
                Ingredientes
              </h2>
              {dish.ingredients && dish.ingredients.length > 0 ? (
                <ul className="divide-y divide-stone-200 text-[9.5px] leading-tight">
                  {dish.ingredients.map((item, idx) => (
                    <li key={idx} className="py-0.5 flex items-baseline justify-between gap-2">
                      <span className="text-stone-900 font-medium">
                        {item.name}
                        {item.notes ? (
                          <span className="text-stone-500 font-normal"> ({item.notes})</span>
                        ) : null}
                      </span>
                      <span className="font-mono-code font-semibold text-stone-800 tabular-nums shrink-0">
                        {item.quantity} {item.unit}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-[9.5px] text-stone-500">Sin ingredientes registrados.</p>
              )}
            </div>

            <div>
              <h2 className="text-[11px] font-bold uppercase tracking-wide text-stone-900 mb-1">
                Elaboración
              </h2>
              {dish.recipeSteps && dish.recipeSteps.length > 0 ? (
                <ol className="space-y-0.5 text-[9.5px] leading-[1.28] text-stone-800">
                  {dish.recipeSteps.map((step, idx) => (
                    <li key={idx} className="flex items-start gap-1">
                      <span className="font-mono-code font-bold text-stone-500 tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-[9.5px] text-stone-500">Sin pasos de elaboración.</p>
              )}
            </div>
          </section>
        )}
      </div>

      {/* 6. Quiet A4 Footer */}
      <footer className="mt-2 pt-1.5 border-t border-stone-200 flex items-center justify-between text-[9px] text-stone-500">
        <span>{dish.name}</span>
        <span>
          {categoryInfo?.label} · {dish.tableware}
        </span>
      </footer>
    </article>
  );
}
