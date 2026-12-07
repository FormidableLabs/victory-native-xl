import { asNumber } from "../../../utils/asNumber";

export const widenByOne = (value: number): [number, number] => [
  value - 1,
  value + 1,
];

export const getXScaleInputBounds = ({
  isNumericalData,
  ixNum,
  domain,
  tickDomain,
  widen = widenByOne,
}: {
  isNumericalData: boolean;
  ixNum: number[];
  domain?: [number] | [number, number];
  tickDomain?: [number, number];
  /** Spreads a one-value domain; time axes widen by a calendar day. */
  widen?: (value: number) => [number, number];
}): [number, number] => {
  const ixMin = isNumericalData
    ? asNumber(domain?.[0] ?? tickDomain?.[0] ?? ixNum.at(0))
    : 0;
  const ixMax = isNumericalData
    ? asNumber(domain?.[1] ?? tickDomain?.[1] ?? ixNum.at(-1))
    : ixNum.length - 1;

  return ixMin === ixMax ? widen(ixMin) : [ixMin, ixMax];
};
