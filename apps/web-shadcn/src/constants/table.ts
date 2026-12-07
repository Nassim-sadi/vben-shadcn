export const TABLE = {
  DEFAULT_PAGE_SIZE: 200,
  /**
   * 所有表格搜索表单默认是否折叠（隐藏搜索输入框）
   * 设为 false 可让搜索表单默认展开
   */
  DEFAULT_SEARCH_COLLAPSED: true,
  /**
   * 是否显示搜索表单内的“展开/收起筛选”切换按钮
   * 关闭后仅能通过工具栏搜索图标显示搜索表单
   */
  SHOW_COLLAPSE_BUTTON: false,
  /**
   * 是否显示工具栏的搜索图标
   * 关闭后搜索表单无法打开，表格始终完整显示
   */
  SHOW_SEARCH_ICON: false,
} as const;
