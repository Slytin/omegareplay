import {
  AutoscaleInfo,
  IChartApiBase,
  IPrimitivePaneRenderer,
  IPrimitivePaneView,
  ISeriesApi,
  ISeriesPrimitive,
  Logical,
  PrimitivePaneViewZOrder,
  SeriesAttachedParameter,
  SeriesType,
  Time,
} from 'lightweight-charts';

export interface TradeExecutionPrimitiveOptions {
  openIdx: number;
  closeIdx: number;
  openTime: Time;
  closeTime: Time;
  openPrice: number;
  closePrice: number;
  tradeType: 'BUY' | 'SELL';
  lots: number;
  netProfit: number;
  entryColor: string;
  exitColor: string;
  bgColor: string;
  panelColor: string;
  textColor: string;
}

class TradeExecutionRenderer implements IPrimitivePaneRenderer {
  private chart: IChartApiBase<Time> | null;
  private series: ISeriesApi<SeriesType, Time> | null;
  private opts: TradeExecutionPrimitiveOptions;

  constructor(
    chart: IChartApiBase<Time> | null,
    series: ISeriesApi<SeriesType, Time> | null,
    opts: TradeExecutionPrimitiveOptions
  ) {
    this.chart = chart;
    this.series = series;
    this.opts = opts;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  draw(target: any): void {
    if (!this.chart || !this.series) return;

    const timeScale = this.chart.timeScale();
    const {
      openIdx,
      closeIdx,
      openTime,
      closeTime,
      openPrice,
      closePrice,
      tradeType,
      lots,
      netProfit,
      entryColor,
      exitColor,
      bgColor,
      panelColor,
    } = this.opts;

    const rawX1 =
      timeScale.logicalToCoordinate(openIdx as unknown as Logical) ??
      timeScale.timeToCoordinate(openTime);
    const rawX2 =
      timeScale.logicalToCoordinate(closeIdx as unknown as Logical) ??
      timeScale.timeToCoordinate(closeTime);
    const rawY1 = this.series.priceToCoordinate(openPrice);
    const rawY2 = this.series.priceToCoordinate(closePrice);

    if (rawX1 === null || rawX2 === null || rawY1 === null || rawY2 === null) {
      return;
    }

    target.useBitmapCoordinateSpace(
      (scope: {
        context: CanvasRenderingContext2D;
        horizontalPixelRatio: number;
        verticalPixelRatio: number;
        bitmapSize: { width: number; height: number };
      }) => {
        const { context: ctx, horizontalPixelRatio: hpr, verticalPixelRatio: vpr, bitmapSize } = scope;
        const paneW = bitmapSize.width / hpr;
        const paneH = bitmapSize.height / vpr;

        let x1 = Number(rawX1);
        let x2 = Number(rawX2);
        const y1 = Number(rawY1);
        const y2 = Number(rawY2);

        // When trade opens and closes on the same candle (or very close horizontally),
        // slightly spread X coordinates within the bar so the Entry -> Exit arrow vector is clear.
        const isSameBar = openIdx === closeIdx || Math.abs(x2 - x1) < 8;
        if (isSameBar) {
          const midX = (x1 + x2) / 2;
          x1 = midX - 6;
          x2 = midX + 6;
        }

        ctx.save();
        ctx.scale(hpr, vpr);

        const dx = x2 - x1;
        const dy = y2 - y1;
        const dist = Math.hypot(dx, dy);
        const angle = Math.atan2(dy, dx);

        // 1. Dashed Execution Connector Line (Entry -> Exit) with dark contrast halo
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.setLineDash([6, 4]);
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.strokeStyle = exitColor;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.restore();

        // 2. Directional Arrowheads along Execution Path
        const drawDirectionalHead = (tipX: number, tipY: number, headLen: number, color: string) => {
          const spread = Math.PI / 6.2;
          const wx1 = tipX - headLen * Math.cos(angle - spread);
          const wy1 = tipY - headLen * Math.sin(angle - spread);
          const wx2 = tipX - headLen * Math.cos(angle + spread);
          const wy2 = tipY - headLen * Math.sin(angle + spread);
          const backX = tipX - headLen * 0.72 * Math.cos(angle);
          const backY = tipY - headLen * 0.72 * Math.sin(angle);

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(tipX, tipY);
          ctx.lineTo(wx1, wy1);
          ctx.lineTo(backX, backY);
          ctx.lineTo(wx2, wy2);
          ctx.closePath();
          ctx.fillStyle = color;
          ctx.fill();
          ctx.lineWidth = 1.25;
          ctx.strokeStyle = bgColor;
          ctx.stroke();
          ctx.restore();
        };

        if (dist >= 10) {
          // Terminal arrowhead pointing into the Exit coordinate
          const stopOffset = 5;
          const tipX = x2 - Math.cos(angle) * stopOffset;
          const tipY = y2 - Math.sin(angle) * stopOffset;
          drawDirectionalHead(tipX, tipY, 10, exitColor);
        }

        if (dist >= 56) {
          // Midpoint directional arrow chevron
          const midX = (x1 + x2) / 2 + Math.cos(angle) * 4;
          const midY = (y1 + y2) / 2 + Math.sin(angle) * 4;
          drawDirectionalHead(midX, midY, 8.5, exitColor);
        }

        // 3. Entry Position Arrow & Coordinate Pin at (x1, y1)
        const isBuy = tradeType === 'BUY';
        const entryDir = isBuy ? 1 : -1; // +1 = arrow below pointing UP into (x1,y1); -1 = arrow above pointing DOWN into (x1,y1)

        // Entry glow + pin dot
        ctx.save();
        ctx.beginPath();
        ctx.arc(x1, y1, 7, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x1, y1, 4, 0, Math.PI * 2);
        ctx.fillStyle = entryColor;
        ctx.fill();
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = bgColor;
        ctx.stroke();

        // Bold Entry Arrow pointing directly at (x1, y1)
        const arrowTipY = y1 + entryDir * 5.5;
        const arrowWingY = y1 + entryDir * 13.5;
        const arrowTailY = y1 + entryDir * 19.5;
        ctx.beginPath();
        ctx.moveTo(x1, arrowTipY);
        ctx.lineTo(x1 - 6.5, arrowWingY);
        ctx.lineTo(x1 - 2.5, arrowWingY);
        ctx.lineTo(x1 - 2.5, arrowTailY);
        ctx.lineTo(x1 + 2.5, arrowTailY);
        ctx.lineTo(x1 + 2.5, arrowWingY);
        ctx.lineTo(x1 + 6.5, arrowWingY);
        ctx.closePath();
        ctx.fillStyle = entryColor;
        ctx.fill();
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = bgColor;
        ctx.stroke();
        ctx.restore();

        // 4. Exit Position Marker & Coordinate Pin at (x2, y2)
        ctx.save();
        ctx.beginPath();
        ctx.arc(x2, y2, 7.5, 0, Math.PI * 2);
        ctx.fillStyle = netProfit >= 0 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(244, 63, 94, 0.22)';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(x2, y2, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = bgColor;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = exitColor;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x2, y2, 2.2, 0, Math.PI * 2);
        ctx.fillStyle = exitColor;
        ctx.fill();
        ctx.restore();

        // 5. Crisp Entry & Exit Callout Pills with Collision Avoidance
        ctx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
        const pnlPrefix = netProfit >= 0 ? '+' : '-';
        const entryText = `${tradeType} ${lots.toFixed(2)}L @ ${openPrice}`;
        const exitText = `EXIT @ ${closePrice} (${pnlPrefix}$${Math.abs(netProfit).toFixed(2)})`;

        const pillH = 19;
        const padX = 6.5;
        const entryW = Math.ceil(ctx.measureText(entryText).width + padX * 2);
        const exitW = Math.ceil(ctx.measureText(exitText).width + padX * 2);

        const clampX = (cx: number, w: number) =>
          Math.max(6, Math.min(paneW - w - 6, cx - w / 2));
        const clampY = (cy: number) =>
          Math.max(6, Math.min(paneH - pillH - 6, cy));

        const entryBoxX = clampX(x1, entryW);
        let entryBoxY = clampY(isBuy ? y1 + 22 : y1 - 22 - pillH);

        const exitBoxX = clampX(x2, exitW);
        // Prefer placing exit badge on the opposite side of the candle if close in X
        const preferAboveExit = Math.abs(x2 - x1) < 150 ? isBuy : y2 <= y1;
        let exitBoxY = clampY(preferAboveExit ? y2 - 14 - pillH : y2 + 14);

        // Prevent vertical overlap if horizontally overlapping
        const horizOverlap =
          entryBoxX < exitBoxX + exitW + 8 && entryBoxX + entryW + 8 > exitBoxX;
        if (horizOverlap && Math.abs(entryBoxY - exitBoxY) < pillH + 5) {
          if (y1 >= y2) {
            entryBoxY = clampY(Math.max(y1, y2) + 22);
            exitBoxY = clampY(Math.min(y1, y2) - 18 - pillH);
          } else {
            entryBoxY = clampY(Math.min(y1, y2) - 22 - pillH);
            exitBoxY = clampY(Math.max(y1, y2) + 18);
          }
        }

        const drawPill = (
          bx: number,
          by: number,
          bw: number,
          text: string,
          borderColor: string,
          textColorHex: string
        ) => {
          ctx.save();
          ctx.beginPath();
          if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(bx, by, bw, pillH, 4);
          } else {
            ctx.rect(bx, by, bw, pillH);
          }
          ctx.fillStyle = panelColor;
          ctx.globalAlpha = 0.94;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.lineWidth = 1;
          ctx.strokeStyle = borderColor;
          ctx.stroke();

          ctx.fillStyle = textColorHex;
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.fillText(text, bx + padX, by + pillH / 2 + 0.5);
          ctx.restore();
        };

        drawPill(entryBoxX, entryBoxY, entryW, entryText, entryColor, '#60A5FA');
        drawPill(exitBoxX, exitBoxY, exitW, exitText, exitColor, exitColor);

        ctx.restore();
      }
    );
  }
}

class TradeExecutionPaneView implements IPrimitivePaneView {
  private chart: IChartApiBase<Time> | null = null;
  private series: ISeriesApi<SeriesType, Time> | null = null;
  private opts: TradeExecutionPrimitiveOptions;

  constructor(opts: TradeExecutionPrimitiveOptions) {
    this.opts = opts;
  }

  setContext(chart: IChartApiBase<Time> | null, series: ISeriesApi<SeriesType, Time> | null) {
    this.chart = chart;
    this.series = series;
  }

  zOrder(): PrimitivePaneViewZOrder {
    return 'top';
  }

  renderer(): IPrimitivePaneRenderer | null {
    if (!this.chart || !this.series) return null;
    return new TradeExecutionRenderer(this.chart, this.series, this.opts);
  }
}

export class TradeExecutionPrimitive implements ISeriesPrimitive<Time> {
  private paneView: TradeExecutionPaneView;
  private views: readonly IPrimitivePaneView[];
  private opts: TradeExecutionPrimitiveOptions;
  private requestUpdate?: () => void;

  constructor(opts: TradeExecutionPrimitiveOptions) {
    this.opts = opts;
    this.paneView = new TradeExecutionPaneView(opts);
    this.views = [this.paneView];
  }

  attached(param: SeriesAttachedParameter<Time>): void {
    this.paneView.setContext(param.chart, param.series);
    this.requestUpdate = param.requestUpdate;
    this.requestUpdate();
  }

  detached(): void {
    this.paneView.setContext(null, null);
    this.requestUpdate = undefined;
  }

  paneViews(): readonly IPrimitivePaneView[] {
    return this.views;
  }

  updateAllViews(): void {
    // Coordinates are computed fresh on every draw pass from chart timeScale & series priceScale
  }

  autoscaleInfo(): AutoscaleInfo | null {
    const minP = Math.min(this.opts.openPrice, this.opts.closePrice);
    const maxP = Math.max(this.opts.openPrice, this.opts.closePrice);
    const span = Math.abs(maxP - minP);
    const pad = Math.max(span * 0.25, maxP * 0.00025);
    return {
      priceRange: {
        minValue: minP - pad,
        maxValue: maxP + pad,
      },
      margins: {
        above: 34,
        below: 34,
      },
    };
  }
}
