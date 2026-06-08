const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');

const windows = [
  { name: 'overview', title: '总览' },
  { name: 'transaction', title: '记账' },
  { name: 'account', title: '账户' },
  { name: 'budget', title: '预算' },
  { name: 'bill', title: '账单' },
  { name: 'member', title: '成员' },
  { name: 'analysis', title: '分析' },
  { name: 'settings', title: '设置' },
];

module.exports = {
  entry: windows.reduce((acc, win) => {
    acc[win.name] = `./src/renderer/windows/${win.name}/index.tsx`;
    return acc;
  }, {}),
  output: {
    path: path.resolve(__dirname, 'dist/renderer'),
    filename: '[name].[contenthash].js',
    clean: true,
  },
  module: {
    rules: [
      {
        test: /\.tsx?$/,
        use: 'ts-loader',
        exclude: /node_modules/,
      },
      {
        test: /\.css$/,
        use: ['style-loader', 'css-loader', 'postcss-loader'],
      },
    ],
  },
  resolve: {
    extensions: ['.tsx', '.ts', '.js'],
    alias: {
      '@': path.resolve(__dirname, 'src/renderer'),
      '@shared': path.resolve(__dirname, 'src/shared'),
    },
  },
  plugins: [
    ...windows.map(win => new HtmlWebpackPlugin({
      filename: `${win.name}.html`,
      title: `家庭预算管家 - ${win.title}`,
      chunks: [win.name],
      templateContent: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="UTF-8">
            <title>${win.title}</title>
          </head>
          <body>
            <div id="root"></div>
          </body>
        </html>
      `,
    })),
  ],
  devServer: {
    port: 3000,
    hot: true,
    historyApiFallback: {
      rewrites: windows.map(win => ({
        from: new RegExp(`^/${win.name}`),
        to: `/${win.name}.html`,
      })),
    },
  },
};
