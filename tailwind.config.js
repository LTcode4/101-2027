module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx,vue}'],
  theme: {
    fontSize: {
      display: ['3.5rem', { lineHeight: '1' }],
      title: ['1.375rem', { lineHeight: '1.3' }],
      body: ['0.875rem', { lineHeight: '1.5' }],
    },
    colors: {
      transparent: 'transparent',
      current: 'currentColor',
      black: '#000000',
      white: '#ffffff',
      red: '#e8413c',
      green: '#3fae5a',
      gold: '#ffd36b',
      blue: '#2f8be6',
      pink: '#ff6fb5',
      purple: '#9b7bff',
      gray: '#7a7f86',
      night: '#05060c',
      mrtRed: '#e3002c',
      mrtBlue: '#0070bd',
      mrtGreen: '#008659',
    },
    opacity: {
      0: '0',
      20: '0.2',
      40: '0.4',
      60: '0.6',
      80: '0.8',
      100: '1',
    },
    extend: {
      fontFamily: {
        mono: ['Fredoka', 'Noto Sans TC', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
