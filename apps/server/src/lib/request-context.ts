import { istDateString, type CityRef, type StateRef } from "@led/shared";
import { getCatalogueMeta, knownTags, loadCities, loadStates } from "./catalogue.js";

export interface CatalogueContext {
  today: string;
  states: StateRef[];
  cities: CityRef[];
  statesByCode: Map<string, StateRef>;
  citiesById: Map<number, CityRef>;
  tags: string[];
  meta: Record<string, string>;
}

export function catalogueContext(): CatalogueContext {
  const states = loadStates();
  const cities = loadCities();
  return {
    today: istDateString(),
    states,
    cities,
    statesByCode: new Map(states.map((state) => [state.code, state])),
    citiesById: new Map(cities.map((city) => [city.id, city])),
    tags: knownTags(),
    meta: getCatalogueMeta(),
  };
}
