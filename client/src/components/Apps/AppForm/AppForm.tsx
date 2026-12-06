import { useState, useEffect, ChangeEvent, SyntheticEvent } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { NewApp } from '../../../interfaces';

import classes from './AppForm.module.css';
import appCategories from '../app-categories.json';

import { ModalForm, InputGroup, Button } from '../../UI';
import { inputHandler, newAppTemplate } from '../../../utility';
import { bindActionCreators } from 'redux';
import { actionCreators } from '../../../store';
import { State } from '../../../store/reducers';

interface Props {
  modalHandler: () => void;
}

const themeIcons = [
  { field: 'iconLight', label: 'Light background icon' },
  { field: 'iconDark', label: 'Dark background icon' },
] as const;
const iconFields = ['icon', 'iconLight', 'iconDark'] as const;
const acceptedIcons = '.jpg,.jpeg,.png,.svg,.ico';
type IconField = typeof iconFields[number];

export const AppForm = ({ modalHandler }: Props): JSX.Element => {
  const { appInUpdate } = useSelector((state: State) => state.apps);

  const dispatch = useDispatch();
  const { addApp, updateApp, setEditApp, createNotification } =
    bindActionCreators(actionCreators, dispatch);

  const [useCustomIcon, toggleUseCustomIcon] = useState<boolean>(false);
  const [iconFiles, setIconFiles] = useState<Partial<Record<IconField, File>>>({});
  const [formData, setFormData] = useState<NewApp>(newAppTemplate);

  useEffect(() => {
    setIconFiles({});
    if (appInUpdate) {
      setFormData({
        ...appInUpdate,
      });
    } else {
      setFormData(newAppTemplate);
    }
  }, [appInUpdate]);

  const inputChangeHandler = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement>,
    options?: { isNumber?: boolean; isBool?: boolean }
  ) => {
    inputHandler<NewApp>({
      e,
      options,
      setStateHandler: setFormData,
      state: formData,
    });
  };

  const fileChangeHandler = (field: IconField, file?: File): void => {
    setIconFiles((current) => ({ ...current, [field]: file }));
  };

  const formSubmitHandler = (e: SyntheticEvent<HTMLFormElement>): void => {
    e.preventDefault();

    for (let field of ['name', 'url', 'icon'] as const) {
      if (/^ +$/.test(formData[field])) {
        createNotification({
          title: 'Error',
          message: `Field cannot be empty: ${field}`,
        });

        return;
      }
    }

    let payload: NewApp | FormData = formData;
    if (iconFields.some((field) => iconFiles[field])) {
      const data = new FormData();
      data.append('name', formData.name);
      data.append('description', formData.description);
      data.append('url', formData.url);
      data.append('isPublic', `${formData.isPublic ? 1 : 0}`);
      data.append('category', formData.category ?? '');
      for (const field of iconFields) {
        data.append(field, iconFiles[field] ?? formData[field]);
      }
      payload = data;
    }

    if (appInUpdate) {
      updateApp(appInUpdate.id, payload);
      modalHandler();
    } else {
      addApp(payload);
    }

    setFormData(newAppTemplate);
    setIconFiles({});
    e.currentTarget.reset();
    setEditApp(null);
  };

  return (
    <ModalForm modalHandler={modalHandler} formHandler={formSubmitHandler}>
      {/* NAME */}
      <InputGroup>
        <label htmlFor="name">App name</label>
        <input
          type="text"
          name="name"
          id="name"
          placeholder="Bookstack"
          required
          value={formData.name}
          onChange={(e) => inputChangeHandler(e)}
        />
      </InputGroup>

      {/* URL */}
      <InputGroup>
        <label htmlFor="url">App URL</label>
        <input
          type="text"
          name="url"
          id="url"
          placeholder="bookstack.example.com"
          required
          value={formData.url}
          onChange={(e) => inputChangeHandler(e)}
        />
      </InputGroup>

      {/* DESCRIPTION */}
      <InputGroup>
        <label htmlFor="description">App description</label>
        <input
          type="text"
          name="description"
          id="description"
          placeholder="My self-hosted app"
          value={formData.description}
          onChange={(e) => inputChangeHandler(e)}
        />
        <span>
          Optional - If description is not set, app URL will be displayed
        </span>
      </InputGroup>

      <InputGroup>
        <label htmlFor="category">Category</label>
        <select
          id="category"
          name="category"
          value={formData.category ?? ''}
          onChange={(e) => inputChangeHandler(e)}
        >
          <option value="">Uncategorized</option>
          {appCategories.map(({ id, name }) => (
            <option key={id} value={id}>{name}</option>
          ))}
        </select>
      </InputGroup>

      {/* ICON */}
      {!useCustomIcon ? (
        // use mdi icon
        <InputGroup>
          <label htmlFor="icon">App icon</label>
          <input
            type="text"
            name="icon"
            id="icon"
            placeholder="book-open-outline"
            required
            value={formData.icon}
            onChange={(e) => inputChangeHandler(e)}
          />
          <span>
            Use icon name from MDI or pass a valid URL.
            <a href="https://pictogrammers.com/library/mdi/" target="blank">
              {' '}
              Click here for reference
            </a>
          </span>
          <span
            onClick={() => toggleUseCustomIcon(!useCustomIcon)}
            className={classes.Switch}
          >
            Switch to custom icon upload
          </span>
        </InputGroup>
      ) : (
        // upload custom icon
        <InputGroup>
          <label htmlFor="icon">App Icon</label>
          <input
            type="file"
            name="icon"
            id="icon"
            required
            onChange={(e) => fileChangeHandler('icon', e.target.files?.[0])}
            accept={acceptedIcons}
          />
          <span
            onClick={() => {
              fileChangeHandler('icon');
              toggleUseCustomIcon(!useCustomIcon);
            }}
            className={classes.Switch}
          >
            Switch to MDI
          </span>
        </InputGroup>
      )}

      <details className={classes.ThemeIcons}>
        <summary>Theme-specific icons</summary>
        <p>Leave an icon blank to use the default on that background.</p>
        {themeIcons.map(({ field, label }) => (
          <InputGroup key={field}>
            <label htmlFor={field}>{label}</label>
            <input
              type="text"
              id={field}
              name={field}
              placeholder="Icon name or image URL"
              value={formData[field]}
              onChange={(e) => inputChangeHandler(e)}
            />
            <input
              type="file"
              aria-label={`Upload ${label.toLowerCase()}`}
              accept={acceptedIcons}
              onChange={(e) => fileChangeHandler(field, e.target.files?.[0])}
            />
          </InputGroup>
        ))}
      </details>

      {/* VISIBILITY */}
      <InputGroup>
        <label htmlFor="isPublic">App visibility</label>
        <select
          id="isPublic"
          name="isPublic"
          value={formData.isPublic ? 1 : 0}
          onChange={(e) => inputChangeHandler(e, { isBool: true })}
        >
          <option value={1}>Visible (anyone can access it)</option>
          <option value={0}>Hidden (authentication required)</option>
        </select>
      </InputGroup>

      {!appInUpdate ? (
        <Button>Add new application</Button>
      ) : (
        <Button>Update application</Button>
      )}
    </ModalForm>
  );
};
