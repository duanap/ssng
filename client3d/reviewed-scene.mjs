// Explicit host integration only; never loads or approves an asset by itself.
import {readReviewedSceneBundle} from './scene-bundle.mjs';
import {prepareActorFactory} from './actor-model.mjs';
export async function prepareReviewedScene(input,review){
 const pack=await readReviewedSceneBundle(input,review),factory=await prepareActorFactory(pack.actorOptions);
 let closed=false;
 return {capability:'REVIEWED_SCENE',manifestBytes:pack.manifestBytes,glbBytes:pack.glbBytes,review:pack.review,
  actorFactory(info){if(closed)throw Error('SCENE_PACKAGE_CLOSED');return factory.create(info);},
  dispose(){if(!closed){closed=true;factory.dispose();}}
 };
}
