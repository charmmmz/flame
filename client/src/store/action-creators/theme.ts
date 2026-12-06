import { Dispatch } from 'redux';
import {
  AddThemeAction,
  DeleteThemeAction,
  EditThemeAction,
  FetchThemesAction,
  SetThemeAction,
  UpdateThemeAction,
} from '../actions/theme';
import { ActionType } from '../action-types';
import { Theme, ApiResponse, ThemeColors } from '../../interfaces';
import { applyAuth, isDarkBackground, parsePABToTheme, parseThemeToPAB } from '../../utility';
import axios, { AxiosError } from 'axios';
import type { State } from '../reducers';

const getAppearance = (colors: ThemeColors) =>
  isDarkBackground(colors.background) ? 'dark' : 'light';

const fallbackThemes = {
  dark: '#effbff;#6ee2ff;#242b33',
  light: '#000000;#5c5c5c;#f2f7ff',
};

export const setTheme =
  (colors: ThemeColors, rememberTheme: boolean = true) =>
  (dispatch: Dispatch<SetThemeAction>) => {
    if (rememberTheme) {
      const palette = parseThemeToPAB(colors);
      localStorage.setItem('theme', palette);
      localStorage.setItem(`theme-${getAppearance(colors)}`, palette);
    }

    for (const [key, value] of Object.entries(colors)) {
      document.body.style.setProperty(`--color-${key}`, value);
    }

    dispatch({
      type: ActionType.setTheme,
      payload: colors,
    });
  };

export const toggleTheme =
  () => (dispatch: Dispatch<SetThemeAction>, getState: () => State) => {
    const { colors } = getState().theme.activeTheme;
    const current = getAppearance(colors);
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem(`theme-${current}`, parseThemeToPAB(colors));
    const palette = localStorage.getItem(`theme-${next}`) ?? fallbackThemes[next];
    setTheme(parsePABToTheme(palette))(dispatch);
  };

export const fetchThemes =
  () => async (dispatch: Dispatch<FetchThemesAction>) => {
    try {
      const res = await axios.get<ApiResponse<Theme[]>>('/api/themes');

      dispatch({
        type: ActionType.fetchThemes,
        payload: res.data.data,
      });
    } catch (err) {
      console.log(err);
    }
  };

export const addTheme =
  (theme: Theme) => async (dispatch: Dispatch<AddThemeAction>) => {
    try {
      const res = await axios.post<ApiResponse<Theme>>('/api/themes', theme, {
        headers: applyAuth(),
      });

      dispatch({
        type: ActionType.addTheme,
        payload: res.data.data,
      });

      dispatch<any>({
        type: ActionType.createNotification,
        payload: {
          title: 'Success',
          message: 'Theme added',
        },
      });
    } catch (err) {
      const error = err as AxiosError<{ error: string }>;

      dispatch<any>({
        type: ActionType.createNotification,
        payload: {
          title: 'Error',
          message: error.response?.data.error,
        },
      });
    }
  };

export const deleteTheme =
  (name: string) => async (dispatch: Dispatch<DeleteThemeAction>) => {
    try {
      const res = await axios.delete<ApiResponse<Theme[]>>(
        `/api/themes/${name}`,
        { headers: applyAuth() }
      );

      dispatch({
        type: ActionType.deleteTheme,
        payload: res.data.data,
      });

      dispatch<any>({
        type: ActionType.createNotification,
        payload: {
          title: 'Success',
          message: 'Theme deleted',
        },
      });
    } catch (err) {
      console.log(err);
    }
  };

export const editTheme =
  (theme: Theme | null) => (dispatch: Dispatch<EditThemeAction>) => {
    dispatch({
      type: ActionType.editTheme,
      payload: theme,
    });
  };

export const updateTheme =
  (theme: Theme, originalName: string) =>
  async (dispatch: Dispatch<UpdateThemeAction>) => {
    try {
      const res = await axios.put<ApiResponse<Theme[]>>(
        `/api/themes/${originalName}`,
        theme,
        { headers: applyAuth() }
      );

      dispatch({
        type: ActionType.updateTheme,
        payload: res.data.data,
      });
    } catch (err) {
      console.log(err);
    }
  };
