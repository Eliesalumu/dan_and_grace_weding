import React from 'react';
import {Composition, registerRoot} from 'remotion';
import {Demo} from './video';

const Root=()=> <Composition id="Demo" component={Demo} durationInFrames={750} fps={30} width={1080} height={1920}/>;
registerRoot(Root);
