import { createContext, useContext } from "react";

/**
 * The band step in pixels along the category axis when `CartesianChart`
 * has `categoryLayout="band"`; `undefined` in point mode. Internal: it is
 * not on the render arg or on `useCartesianChartContext`. A number, so
 * marks reading it re-render only when the step changes.
 */
const CategoryBandContext = createContext<number | undefined>(undefined);

export const CategoryBandProvider = CategoryBandContext.Provider;

/** The band step in pixels, or `undefined` (point mode, or no chart). */
export const useCategoryBandStep = () => useContext(CategoryBandContext);
