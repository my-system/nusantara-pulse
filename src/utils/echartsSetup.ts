import * as echarts from 'echarts/core';
import {
  BarChart,
  LineChart,
  RadarChart,
  ScatterChart,
} from 'echarts/charts';
import {
  GridComponent,
  LegendComponent,
  MarkLineComponent,
  RadarComponent,
  TooltipComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';

echarts.use([
  LineChart,
  BarChart,
  ScatterChart,
  RadarChart,
  GridComponent,
  TooltipComponent,
  MarkLineComponent,
  RadarComponent,
  LegendComponent,
  CanvasRenderer,
]);

export { echarts };
