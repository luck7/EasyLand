import '@testing-library/jest-dom/vitest';

// jsdom 未实现 scrollIntoView（ParcelList 选中自动滚动），测试环境补桩
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {};
}
