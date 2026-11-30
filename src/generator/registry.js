// 建筑模板登记处：新增一座建筑，在这里加一行 import，并放进 TEMPLATES。
// 顺序就是界面里“建筑”按钮的顺序。
import * as Dayanta from './dayanta.js';
import * as Jiulou from './jiulou.js';

export const TEMPLATES = [Dayanta, Jiulou];
